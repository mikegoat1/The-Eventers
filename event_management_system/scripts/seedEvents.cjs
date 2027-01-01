/*
 * Loads fictional sample events with dates relative to today.
 *
 *   npm run seed:events                     preview only, changes nothing
 *   npm run seed:events -- --apply          replace the sample events
 *   npm run seed:events -- --remove=ID,ID   also remove these events
 *   npm run seed:events -- --restore=FILE   undo a run from its backup file
 *
 * Only events marked as samples, or named in legacyEventNames.json with no
 * organizer, are replaced. Events created by real users are left alone.
 */
const fs = require('fs');
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const sampleEvents = require('../Data/events.json');
const legacyNames = require('../Data/legacyEventNames.json');
const sampleUsers = require('../Data/users.json');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const MONGODB_URI =
  process.env.MONGODB_URI ||
  'mongodb://localhost:27017/event_management_system';
const { EJSON } = mongoose.mongo.BSON;
const RELATED = ['rsvps', 'messages', 'reminders'];
const DAY_MS = 24 * 60 * 60 * 1000;

const args = process.argv.slice(2);
const option = (name) =>
  args.find((arg) => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

// Sample times are Pacific Standard Time.
const toEventDate = ({ daysFromNow, time }) => {
  const day = new Date(Date.now() - 8 * 60 * 60 * 1000 + daysFromNow * DAY_MS)
    .toISOString()
    .slice(0, 10);
  return new Date(`${day}T${time}:00-08:00`);
};

// Some originals may still exist if a run stopped part way, so restoring
// replaces them instead of failing on a duplicate id.
const putBack = async (collection, documents) => {
  if (documents.length === 0) return;
  await collection.bulkWrite(
    documents.map((document) => ({
      replaceOne: {
        filter: { _id: document._id },
        replacement: document,
        upsert: true,
      },
    }))
  );
};

const insertAll = async (collection, documents) => {
  if (documents.length > 0) await collection.insertMany(documents);
};

const restore = async (db, file) => {
  const backup = EJSON.parse(fs.readFileSync(file, 'utf-8'), {
    relaxed: false,
  });
  const inserted = backup.insertedEventIds;
  await db.collection('events').deleteMany({ _id: { $in: inserted } });
  for (const name of RELATED) {
    await db.collection(name).deleteMany({ eventId: { $in: inserted } });
  }
  for (const name of ['events', ...RELATED]) {
    await putBack(db.collection(name), backup[name]);
  }
  console.log(`Restored ${backup.events.length} events from ${file}.`);
};

const buildSamples = async (db) => {
  const usernames = sampleUsers.map(({ username }) => username.toLowerCase());
  const users = await db
    .collection('users')
    .find({ username: { $in: usernames } }, { projection: { username: 1 } })
    .sort({ username: 1 })
    .toArray();
  const idByName = new Map(users.map((user) => [user.username, user._id]));

  const events = sampleEvents.map((sample, index) => {
    const organizer = idByName.get(sample.organizer);
    if (!organizer) {
      throw new Error(
        `Sample user "${sample.organizer}" is missing. Run npm run seed:users first.`
      );
    }
    // Start at a different user each time so guest lists vary.
    const guests = users
      .map((_, offset) => users[(index * 7 + offset) % users.length]._id)
      .filter((id) => !id.equals(organizer))
      .slice(0, sample.attendeeCount - 1);
    return {
      _id: new mongoose.Types.ObjectId(),
      name: sample.name,
      date: toEventDate(sample),
      location: sample.location,
      description: sample.description,
      category: sample.category,
      organizer,
      attendees: [organizer, ...guests],
      isSample: true,
      __v: 0,
    };
  });
  const rsvps = events.flatMap((event) =>
    event.attendees.map((userId) => ({
      eventId: event._id,
      userId,
      status: 'attending',
      __v: 0,
    }))
  );
  return { events, rsvps };
};

const seed = async (db) => {
  const extraIds = (option('remove') || '')
    .split(',')
    .filter(Boolean)
    .map((id) => new mongoose.Types.ObjectId(id));
  const backup = {
    events: await db
      .collection('events')
      .find({
        $or: [
          { isSample: true },
          { name: { $in: legacyNames }, organizer: { $exists: false } },
          { _id: { $in: extraIds } },
        ],
      })
      .toArray(),
  };
  const removedIds = backup.events.map(({ _id }) => _id);
  for (const name of RELATED) {
    backup[name] = await db
      .collection(name)
      .find({ eventId: { $in: removedIds } })
      .toArray();
  }
  const { events, rsvps } = await buildSamples(db);
  backup.insertedEventIds = events.map(({ _id }) => _id);

  const total = await db.collection('events').countDocuments();
  console.log(`Database: ${db.databaseName} (${total} events)`);
  console.log(`\nRemove ${backup.events.length} events:`);
  backup.events.forEach(({ _id, name, date }) =>
    console.log(`  - ${_id} ${date.toISOString().slice(0, 10)} ${name}`)
  );
  RELATED.forEach((name) =>
    console.log(`Remove ${backup[name].length} related ${name}`)
  );
  console.log(`\nAdd ${events.length} events and ${rsvps.length} rsvps:`);
  events.forEach(({ name, date, attendees }) =>
    console.log(
      `  + ${date.toISOString().slice(0, 10)} ${name} (${attendees.length} going)`
    )
  );
  console.log(`\nKeep ${total - backup.events.length} other events.`);

  if (!args.includes('--apply')) {
    console.log('\nPreview only. Add --apply to make these changes.');
    return;
  }

  const folder = path.resolve(__dirname, '../.seed-backups');
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${Date.now()}.json`);
  fs.writeFileSync(file, EJSON.stringify(backup, { relaxed: false }));
  console.log(`\nBackup saved to ${file}`);

  // Add first, so a failure part way through never leaves the site empty.
  await insertAll(db.collection('events'), events);
  await insertAll(db.collection('rsvps'), rsvps);
  for (const name of RELATED) {
    await db.collection(name).deleteMany({ eventId: { $in: removedIds } });
  }
  await db.collection('events').deleteMany({ _id: { $in: removedIds } });
  console.log('Sample events replaced.');
};

const run = async () => {
  try {
    await mongoose.connect(MONGODB_URI);
    const { db } = mongoose.connection;
    const restoreFile = option('restore');
    await (restoreFile ? restore(db, restoreFile) : seed(db));
  } catch (error) {
    console.error('Event seeding failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

run();
