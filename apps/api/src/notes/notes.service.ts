import { Injectable, NotFoundException } from '@nestjs/common';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { imagesSql, itemImages } from '../images/image-rows.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PlaceService } from '../projects/place.service.js';
import { itemViewSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import {
  NONE,
  type CreateNote,
  type ListNotes,
  type Note,
  type NoteList,
  type NoteSort,
  type UpdateNote,
} from './note.dto.js';

const select = {
  id: true,
  title: true,
  description: true,
  projectId: true,
  project: { select: { areaId: true } },
  areaId: true,
  images: itemImages,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.NoteSelect;

type NoteRow = Prisma.NoteGetPayload<{ select: typeof select }>;

const toNote = ({ project, ...note }: NoteRow): Note => ({
  ...note,
  areaId: project ? project.areaId : note.areaId,
});

// These refer to notes as n, and to a note's project and area as p and a.

const sortColumns: Record<NoteSort, Prisma.Sql> = {
  title: Prisma.sql`lower(n.title)`,
  project: Prisma.sql`lower(p.name)`,
  area: Prisma.sql`lower(a.name)`,
  createdAt: Prisma.sql`n.created_at`,
  updatedAt: Prisma.sql`n.updated_at`,
};

const placeSql = (column: Prisma.Sql, id: string) =>
  id === NONE
    ? Prisma.sql`${column} IS NULL`
    : Prisma.sql`${column} = ${id}::uuid`;

/** Every method is limited to one user's notes. */
@Injectable()
export class NotesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly events: EventsService,
    private readonly places: PlaceService,
  ) {}

  create(userId: string, input: CreateNote): Promise<Note> {
    return this.prisma.$transaction(async (db) => {
      const nowhere = { projectId: null, areaId: null };
      const place = await this.places.change(
        db,
        userId,
        'note',
        nowhere,
        input,
      );
      const { title, description } = input;
      const note = await db.note.create({
        data: { userId, title, description, ...place },
        select,
      });
      await this.events.itemCreated(db, userId, 'note', note.id);
      return toNote(note);
    });
  }

  /** Without a view, returns every note, including archived ones. */
  async list(
    userId: string,
    { view, projectId, areaId, sort, direction, ...paging }: ListNotes,
  ): Promise<NoteList> {
    const filters = [
      Prisma.sql`n.user_id = ${userId}::uuid`,
      itemViewSql(Prisma.sql`n.archived_at`, view),
      ...(projectId ? [placeSql(Prisma.sql`n.project_id`, projectId)] : []),
      ...(areaId ? [placeSql(Prisma.sql`a.id`, areaId)] : []),
    ];
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      Prisma.sql`n.updated_at DESC`,
      Prisma.sql`n.created_at DESC`,
      Prisma.sql`n.id DESC`,
    ];
    const matches = Prisma.sql`
      FROM notes n
      LEFT JOIN projects p ON p.id = n.project_id
      LEFT JOIN areas a ON a.id =
        CASE WHEN n.project_id IS NULL THEN n.area_id ELSE p.area_id END
      WHERE ${Prisma.join(filters, ' AND ')}`;
    // Prisma cannot sort by the area that applies to a note, which is its
    // project's if it has one.
    const notes = this.prisma.$queryRaw<Note[]>`
      SELECT
        n.id, n.title, n.description, n.project_id AS "projectId",
        a.id AS "areaId",
        ${imagesSql(Prisma.sql`i.note_id`, Prisma.sql`n.id`)},
        n.archived_at AS "archivedAt",
        n.created_at AS "createdAt", n.updated_at AS "updatedAt"
      ${matches}
      ORDER BY ${Prisma.join(order)}
      ${pageSql(paging)}`;
    return findPage(paging, notes, async () =>
      toTotal(
        await this.prisma.$queryRaw`SELECT count(*)::int AS total ${matches}`,
      ),
    );
  }

  /** Also returns archived notes. */
  async get(
    userId: string,
    id: string,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<Note> {
    const note = await db.note.findUnique({
      where: { id, userId },
      select,
    });
    if (!note) throw notFound();
    return toNote(note);
  }

  update(userId: string, id: string, input: UpdateNote): Promise<Note> {
    return this.events.changeItem(userId, 'note', id, 'updated', async (db) => {
      // The rules depend on the saved fields.
      const current = await db.note.findUnique({ where: { id, userId } });
      if (!current) throw notFound();
      const { title, description } = input;
      const place = await this.places.change(
        db,
        userId,
        'note',
        current,
        input,
      );
      const note = await db.note.update({
        where: { id, userId },
        data: { title, description, ...place },
        select,
      });
      return toNote(note);
    });
  }

  archive(userId: string, id: string): Promise<Note> {
    return this.events.changeItem(
      userId,
      'note',
      id,
      'archived',
      async (db) => {
        // Archiving twice, such as on a retry, keeps the original time.
        await db.note.updateMany({
          where: { id, userId, archivedAt: null },
          data: { archivedAt: new Date() },
        });
        return this.get(userId, id, db);
      },
    );
  }

  restore(userId: string, id: string): Promise<Note> {
    return this.events.changeItem(
      userId,
      'note',
      id,
      'restored',
      async (db) => {
        await db.note.updateMany({
          where: { id, userId, archivedAt: { not: null } },
          data: { archivedAt: null },
        });
        return this.get(userId, id, db);
      },
    );
  }
}

// Also used for another user's note, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Note not found');
