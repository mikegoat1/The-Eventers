import connectToDatabase from '../lib/mongoose';
import { Event, Message, Reminder, Rsvp } from '../models/index';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';
import { toSearchPattern } from '../utils/toSearchPattern';

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isEventOrganizer = (event, userId) => {
  return event.organizer?.toString() === userId;
};

const applyDefinedUpdates = (event, updates) => {
  Object.entries(updates).forEach(([key, value]) => {
    if (value !== undefined) {
      event[key] = value;
    }
  });
};

export const getAllEvents = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  // The enhanced method allows for both filtered and unfiltered event retrieval through the same endpoint:
  // /api/events (all events)
  // /api/events?search=party (search events)
  // /api/events?category=Music (filter by category)
  // /api/events?search=party&category=Music (combined search and filter)
  const search = toSearchPattern(req.query.search);
  const { category } = req.query;
  let filter = {};
  try {
    await connectToDatabase();
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { location: { $regex: search, $options: 'i' } },
      ];
    }

    if (category) {
      filter.category = String(category);
    }

    const events = await Event.find(filter);
    res.status(200).json(events);
  } catch (error) {
    console.error('Error fetching events:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const getEventById = async (req, res, id) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid event id' });
  }
  try {
    await connectToDatabase();
    const event = await Event.findById(id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    res.status(200).json(event);
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateEvent = async (req, res, id) => {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid event id' });
  }
  if (!req.userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  const { name, date, location, description, attendees, category } = req.body;
  try {
    await connectToDatabase();
    const event = await Event.findById(id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    if (!isEventOrganizer(event, req.userId)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    applyDefinedUpdates(event, {
      name,
      description,
      date,
      location,
      attendees,
      category,
    });
    await event.save();
    res.status(200).json({ message: 'Event updated' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const createEvent = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  const { name, date, location, description, category } = req.body;
  const organizer = req.userId;

  try {
    await connectToDatabase();
    const event = new Event({
      name,
      date,
      location,
      description,
      attendees: [],
      organizer,
      category,
    });
    await event.save();

    if (organizer) {
      await Rsvp.findOneAndUpdate(
        { eventId: event._id, userId: organizer },
        { status: 'attending' },
        { upsert: true, returnDocument: 'after' }
      );
      await Event.findByIdAndUpdate(event._id, {
        $addToSet: { attendees: organizer },
      });
    }
    res.status(200).json({ message: 'Event created' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const deleteEvent = async (req, res, id) => {
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', ['DELETE']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid event id' });
  }
  if (!req.userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  try {
    await connectToDatabase();
    const event = await Event.findById(id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    if (!isEventOrganizer(event, req.userId)) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    await event.deleteOne();
    await Promise.all(
      [Rsvp, Message, Reminder].map((Model) =>
        Model.deleteMany({ eventId: id })
      )
    );
    res.status(200).json({ message: 'Event deleted' });
  } catch (error) {
    console.error('Error deleting event:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
