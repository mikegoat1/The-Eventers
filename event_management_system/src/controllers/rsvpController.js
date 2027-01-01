import connectToDatabase from '../lib/mongoose';
import { validationResult } from 'express-validator';
import { Rsvp, Event } from '../models';
import mongoose from 'mongoose';

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

export const getRsvp = async (req, res) => {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    await connectToDatabase();

    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    const rsvps = await Rsvp.find({ userId }).populate('eventId');

    // Populating a deleted event returns null for older or concurrent RSVPs.
    const events = rsvps
      .filter(({ eventId }) => eventId != null)
      .map(({ eventId: event }) => {
        return {
          _id: event._id.toString(),
          name: event.name,
          date: event.date,
          description: event.description,
          category: event.category,
          location: event.location,
          attendees: event.attendees || [],
        };
      });

    res.status(200).json({ events });
  } catch (error) {
    console.error('Error fetching RSVPs:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const createRsvp = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const { eventId, status } = req.body;
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (!isValidObjectId(eventId)) {
    return res.status(400).json({ message: 'Invalid event id' });
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    await connectToDatabase();

    if (!(await Event.exists({ _id: eventId }))) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if RSVP already exists
    let rsvp = await Rsvp.findOne({ eventId, userId });

    if (rsvp) {
      const previousStatus = rsvp.status;
      rsvp.status = status;
      await rsvp.save();

      // Sync with Event.attendees
      if (previousStatus !== 'attending' && status === 'attending') {
        await Event.findByIdAndUpdate(eventId, {
          $addToSet: { attendees: userId },
        });
      } else if (previousStatus === 'attending' && status !== 'attending') {
        await Event.findByIdAndUpdate(eventId, {
          $pull: { attendees: userId },
        });
      }

      return res.status(200).json({ message: 'RSVP updated' });
    }

    // If not found, create new RSVP
    rsvp = new Rsvp({ eventId, userId, status });
    await rsvp.save();

    if (status === 'attending') {
      await Event.findByIdAndUpdate(eventId, {
        $addToSet: { attendees: userId },
      });
    }

    res.status(200).json({ message: 'RSVP created' });
  } catch (error) {
    console.error('Error creating/updating RSVP:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const updateRsvp = async (req, res, id) => {
  if (req.method !== 'PUT') {
    res.setHeader('Allow', ['PUT']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  const { status } = req.body;
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid RSVP id' });
  }
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    await connectToDatabase();
    const rsvp = await Rsvp.findById(id).exec();
    if (!rsvp) {
      return res.status(404).json({ message: 'RSVP not found' });
    }
    if (rsvp.userId.toString() !== userId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const previousStatus = rsvp.status;
    rsvp.status = status;
    await rsvp.save();
    if (previousStatus !== 'attending' && status === 'attending') {
      await Event.findByIdAndUpdate(rsvp.eventId, {
        $addToSet: { attendees: rsvp.userId },
      });
    } else if (previousStatus === 'attending' && status !== 'attending') {
      await Event.findByIdAndUpdate(rsvp.eventId, {
        $pull: { attendees: rsvp.userId },
      });
    }
    res.status(200).json({ message: 'RSVP updated' });
  } catch (error) {
    console.error('Error updating RSVP:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

export const deleteRsvp = async (req, res, id) => {
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', ['DELETE']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  if (!isValidObjectId(id)) {
    return res.status(400).json({ message: 'Invalid RSVP id' });
  }
  try {
    await connectToDatabase();
    const rsvp = await Rsvp.findById(id);
    if (!rsvp) {
      return res.status(404).json({ message: 'RSVP not found' });
    }
    if (rsvp.userId.toString() !== userId) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (rsvp.status === 'attending') {
      await Event.findByIdAndUpdate(rsvp.eventId, {
        $pull: { attendees: rsvp.userId },
      });
    }
    await rsvp.deleteOne();
    res.status(200).json({ message: 'RSVP deleted' });
  } catch (error) {
    console.error('Error deleting RSVP:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};
