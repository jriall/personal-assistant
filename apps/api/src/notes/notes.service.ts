import { Injectable, NotFoundException } from '@nestjs/common';
import { hasChanges } from '../events/event.js';
import { EventsService } from '../events/events.service.js';
import { Prisma } from '../generated/prisma/client.js';
import {
  attachmentsSql,
  itemAttachments,
} from '../attachments/attachment-rows.js';
import { coverSql, itemCovers, withCover } from '../covers/cover-rows.js';
import { imagesSql, itemImages } from '../images/image-rows.js';
import { lockItem } from '../prisma/lock-item.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { PlaceService } from '../projects/place.service.js';
import { countValues, NONE } from '../validation/filter-counts.js';
import { itemViewSql, sortSql } from '../validation/list.js';
import { findPage, pageSql, toTotal } from '../validation/paging.js';
import type {
  CountNotes,
  CreateNote,
  ListNotes,
  Note,
  NoteCounts,
  NoteList,
  NoteSort,
  UpdateNote,
} from './note.dto.js';
import {
  noteArchivedEvent,
  noteCreatedEvent,
  noteRestoredEvent,
  noteUpdatedEvent,
} from './note-events.js';

const select = {
  id: true,
  title: true,
  description: true,
  projectId: true,
  project: { select: { areaId: true } },
  areaId: true,
  covers: itemCovers,
  images: itemImages,
  attachments: itemAttachments,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.NoteSelect;

type NoteRow = Prisma.NoteGetPayload<{ select: typeof select }>;

const toNote = ({ project, ...note }: NoteRow): Note => ({
  ...withCover(note),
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

/** Which notes a list shows. The area is their project's if they have one. */
function matchesSql(userId: string, { view, projectId, areaId }: CountNotes) {
  const filters = [
    Prisma.sql`n.user_id = ${userId}::uuid`,
    itemViewSql(Prisma.sql`n.archived_at`, view),
    ...(projectId ? [placeSql(Prisma.sql`n.project_id`, projectId)] : []),
    ...(areaId ? [placeSql(Prisma.sql`a.id`, areaId)] : []),
  ];
  return Prisma.sql`
    FROM notes n
    LEFT JOIN projects p ON p.id = n.project_id
    LEFT JOIN areas a ON a.id =
      CASE WHEN n.project_id IS NULL THEN n.area_id ELSE p.area_id END
    WHERE ${Prisma.join(filters, ' AND ')}`;
}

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
      await this.events.record(db, userId, noteCreatedEvent(note));
      return toNote(note);
    });
  }

  /** Without a view, returns every note, including archived ones. */
  async list(
    userId: string,
    { view, projectId, areaId, sort, direction, ...paging }: ListNotes,
  ): Promise<NoteList> {
    const order = [
      ...(sort ? [sortSql(sortColumns[sort], direction)] : []),
      Prisma.sql`n.updated_at DESC`,
      Prisma.sql`n.created_at DESC`,
      Prisma.sql`n.id DESC`,
    ];
    const matches = matchesSql(userId, { view, projectId, areaId });
    // Prisma cannot sort by the area that applies to a note, which is its
    // project's if it has one.
    const notes = this.prisma.$queryRaw<Note[]>`
      SELECT
        n.id, n.title, n.description, n.project_id AS "projectId",
        a.id AS "areaId",
        ${coverSql(Prisma.sql`cov.note_id`, Prisma.sql`n.id`)},
        ${imagesSql(Prisma.sql`i.note_id`, Prisma.sql`n.id`)},
        ${attachmentsSql(Prisma.sql`att.note_id`, Prisma.sql`n.id`)},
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

  async count(
    userId: string,
    { view, projectId, areaId }: CountNotes,
  ): Promise<NoteCounts> {
    const count = (column: Prisma.Sql, others: CountNotes) =>
      countValues(
        this.prisma,
        column,
        Prisma.sql`n.id`,
        matchesSql(userId, { view, ...others }),
      );
    const [project, area] = await Promise.all([
      count(Prisma.sql`n.project_id`, { areaId }),
      count(Prisma.sql`a.id`, { projectId }),
    ]);
    return { project, area };
  }

  /** Also returns archived notes. */
  async get(userId: string, id: string): Promise<Note> {
    const note = await this.prisma.note.findUnique({
      where: { id, userId },
      select,
    });
    if (!note) throw notFound();
    return toNote(note);
  }

  update(userId: string, id: string, input: UpdateNote): Promise<Note> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      const { title, description } = input;
      const place = await this.places.change(db, userId, 'note', before, input);
      const after = await db.note.update({
        where: { id, userId },
        data: { title, description, ...place },
        select,
      });
      const event = noteUpdatedEvent(before, after);
      if (hasChanges(event)) await this.events.record(db, userId, event);
      return toNote(after);
    });
  }

  archive(userId: string, id: string): Promise<Note> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      // Archiving twice, such as on a retry, keeps the original time.
      if (before.archivedAt) return toNote(before);
      const after = await db.note.update({
        where: { id, userId },
        data: { archivedAt: new Date() },
        select,
      });
      await this.events.record(db, userId, noteArchivedEvent(after));
      return toNote(after);
    });
  }

  restore(userId: string, id: string): Promise<Note> {
    return this.prisma.$transaction(async (db) => {
      const before = await this.lock(db, userId, id);
      if (!before.archivedAt) return toNote(before);
      const after = await db.note.update({
        where: { id, userId },
        data: { archivedAt: null },
        select,
      });
      await this.events.record(db, userId, noteRestoredEvent(before, after));
      return toNote(after);
    });
  }

  /** Makes simultaneous changes to the same note take turns, and returns it. */
  private async lock(
    db: Prisma.TransactionClient,
    userId: string,
    id: string,
  ): Promise<NoteRow> {
    await lockItem(db, userId, 'note', id);
    const note = await db.note.findUnique({ where: { id, userId }, select });
    if (!note) throw notFound();
    return note;
  }
}

// Also used for another user's note, so as not to reveal that it exists.
const notFound = () => new NotFoundException('Note not found');
