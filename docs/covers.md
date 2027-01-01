# Covers

A project, area or note can have a cover: a wide image across the top of its page. A book can have one too, which is a picture of its front. A cover is only for show, so it is separate from the item's [images](images.md) and does not count towards their limit.

The API cleans a cover in the same way as an image, and keeps it in the same bucket, so it needs no other setup. Its two files are also called `image.webp` and `thumbnail.webp`, but the smaller one is up to 1,280 pixels long instead of 400, because a phone shows it across the whole screen. A book's is up to 720, because it takes up less of the screen and a list loads many.

`position` is which part to show when the cover is taller than its space, from 0 for the top to 100 for the bottom. It is the same as `object-position: 50% <position>%` in CSS. Both apps use the same one, although their spaces have different shapes. A book's cover is shown whole, so its position is ignored.

A book's cover can also come from [Open Library](https://openlibrary.org), when the app finds it by title and author or the user chooses one. It is then cleaned and kept like any other. `book_cover_searches` remembers what was found for each book, which the [rules for book covers](../.claude/rules/book-covers.md) explain.

Adding a cover replaces any other. The old one stays until the new one is saved, and its files are then removed. They can be recovered for 90 days, like those of images.

In the web app, **Add cover** is beside the title, and the buttons to move, change and remove a cover are on it. They appear when it is pointed at or reached with the keyboard, and are always there on a touch screen. It is 240 pixels high, or 180 on a phone. Its link is a request of its own, so the page never waits for the picture, but keeps room for it. The browser chooses between the two copies by the width of the screen.

In both apps, a book's page shows the whole cover, above a blurred copy of itself. The pencil on it opens covers from Open Library to choose from, and the buttons to add a photo or remove the cover. For a book without an author, it first offers authors, because a cover is only looked for with one.

On the other pages of the Android app, an image button in the header adds a cover, and a pencil on the cover opens a menu to change, move or remove it. It is 180 pixels high, and always the smaller copy. The phone saves that copy the first time it is shown, so it then needs neither a link nor a connection. Without a connection, one that the phone has never shown is a plain band, or for a book in a list its title and author, and covers cannot be changed. The covers in a list ask for the links that they need in one request.

In both apps the lower edge of the picture fades into the page. As the page scrolls, the picture comes down a little and fades, and the text goes over it, unless the device asks for reduced motion. On a book's page, only the blurred copy does this. In the web app this needs a browser with CSS scroll-driven animations, and others scroll it with the page.

## Recovering covers

Run the SQL below in Neon's SQL editor. Restore the files first, so that the app never shows a cover without them.

**A cover removed or replaced by mistake.** Find it by the item it was on, using `project_id`, `area_id` or `book_id` instead for other items:

```sql
SELECT id, file_key, deleted_at FROM covers
WHERE note_id = '<item ID>' AND deleted_at IS NOT NULL ORDER BY deleted_at DESC;
```

An item can only have one, so if it has another now, remove that in the app. Then restore the files, and the cover:

```sh
gcloud storage restore "gs://personal-assistant-518815-images/<file_key>/*"
```

```sql
UPDATE covers SET deleted_at = NULL, files_deleted_at = NULL WHERE id = '<cover ID>';
```

Then [record it](images.md#recording-a-recovered-image) in the same way as an image, with `cover.restored` as the name.

**After [restoring a backup](backups.md#restoring-a-backup)**, compare the bucket with the database, as described for [images](images.md#recovering-images). To add back a cover that is missing from the database, use the labels of its file, and the column and table that match `itemType`:

```sql
INSERT INTO covers (id, user_id, note_id, file_key, width, height, size_bytes, created_at)
SELECT '<coverId>', user_id, id, '<file_key>', <width>, <height>, <size>, '<timeCreated>'
FROM notes WHERE id = '<itemId>';
```

Its position is not in the labels, so it starts in the middle again. Then record it as above.

The app never looks for a book's cover again once it has one, or once the user has added or removed one, so nothing replaces a cover that you restore. To look for one again, delete the book's row:

```sql
DELETE FROM book_cover_searches WHERE book_id = '<book ID>';
```
