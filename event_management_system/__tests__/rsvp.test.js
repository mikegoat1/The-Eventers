import { createMocks } from 'node-mocks-http';
import {
  getRsvp,
  createRsvp,
  updateRsvp,
  deleteRsvp,
} from '../src/controllers/rsvpController';
import Rsvp from '../src/models/Rsvp';
import Event from '../src/models/Event';

jest.mock('../src/lib/mongoose');
jest.mock('../src/models/Rsvp');
jest.mock('../src/models/Event', () => ({
  exists: jest.fn().mockResolvedValue({ _id: 'event' }),
  findByIdAndUpdate: jest.fn().mockResolvedValue({}),
}));
describe('RSVP API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET /api/rsvp', () => {
    it.each([
      ['mixed', [null, { _id: 'live', name: 'Live' }], ['live']],
      ['all deleted', [null, null], []],
      ['empty', [], []],
    ])(
      'returns only surviving events for %s records',
      async (_, events, ids) => {
        const { req, res } = createMocks({ method: 'GET' });
        req.userId = 'attendee';
        Rsvp.find = jest.fn().mockReturnValue({
          populate: jest
            .fn()
            .mockResolvedValue(events.map((eventId) => ({ eventId }))),
        });

        await getRsvp(req, res);

        expect(Rsvp.find).toHaveBeenCalledWith({ userId: 'attendee' });
        expect(res._getStatusCode()).toBe(200);
        expect(res._getJSONData().events.map((event) => event._id)).toEqual(
          ids
        );
      }
    );
  });

  describe('POST /api/rsvp', () => {
    it('should return 405 if method is not POST', async () => {
      const { req, res } = createMocks({
        method: 'GET',
      });

      await createRsvp(req, res);

      expect(res._getStatusCode()).toBe(405);
      expect(res._getJSONData()).toEqual({ message: 'Method Not Allowed' });
    });

    it('returns 404 when the event does not exist', async () => {
      Event.exists.mockResolvedValueOnce(null);
      Rsvp.findOne = jest.fn();
      const { req, res } = createMocks({
        method: 'POST',
        body: { eventId: '507f1f77bcf86cd799439021', status: 'attending' },
      });
      req.userId = 'userId123';

      await createRsvp(req, res);

      expect(res._getStatusCode()).toBe(404);
      expect(Rsvp.findOne).not.toHaveBeenCalled();
    });

    it('should return 200 if RSVP is created successfully', async () => {
      Rsvp.prototype.save = jest.fn().mockResolvedValue({
        eventId: '507f1f77bcf86cd799439021',
        userId: 'userId123',
        status: 'attending',
      });

      // ensure findOne returns null so controller creates a new RSVP
      Rsvp.findOne = jest.fn().mockResolvedValue(null);

      const { req, res } = createMocks({
        method: 'POST',
        body: {
          eventId: '507f1f77bcf86cd799439021',
          userId: 'userId123',
          status: 'attending',
        },
      });
      // simulate authenticated user
      req.userId = 'userId123';

      await createRsvp(req, res);

      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData()).toEqual({ message: 'RSVP created' });
    });

    it('should return 500 if there is an internal server error', async () => {
      Rsvp.prototype.save = jest
        .fn()
        .mockRejectedValue(new Error('Database error'));

      // ensure findOne returns null so controller attempts to create
      Rsvp.findOne = jest.fn().mockResolvedValue(null);

      const { req, res } = createMocks({
        method: 'POST',
        body: {
          eventId: '507f1f77bcf86cd799439021',
          userId: 'userId123',
          status: 'attending',
        },
      });
      // simulate authenticated user
      req.userId = 'userId123';

      await createRsvp(req, res);

      expect(res._getStatusCode()).toBe(500);
      expect(res._getJSONData()).toEqual({ message: 'Internal server error' });
    });
  });

  describe('PUT /api/rsvp', () => {
    it('should return 405 if method is not PUT', async () => {
      const { req, res } = createMocks({
        method: 'GET',
      });

      await updateRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(405);
      expect(res._getJSONData()).toEqual({ message: 'Method Not Allowed' });
    });

    it('should return 404 if RSVP is not found', async () => {
      Rsvp.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue(null),
      });

      const { req, res } = createMocks({
        method: 'PUT',
        body: {
          status: 'maybe',
        },
      });

      // simulate authenticated user
      req.userId = 'userId123';

      await updateRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(404);
      expect(res._getJSONData()).toEqual({ message: 'RSVP not found' });
    });

    it('should return 200 if RSVP is updated successfully', async () => {
      Rsvp.findById.mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: 'mockId',
          status: 'attending',
          save: jest.fn().mockResolvedValue(true),
          eventId: '507f1f77bcf86cd799439021',
          userId: 'userId123',
        }),
      });
      const { req, res } = createMocks({
        method: 'PUT',
        body: {
          status: 'maybe',
        },
      });

      // simulate authenticated user
      req.userId = 'userId123';

      await updateRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData()).toEqual({ message: 'RSVP updated' });
    });

    it('should return 500 if there is an internal server error', async () => {
      Rsvp.findById.mockReturnValue({
        exec: jest.fn().mockRejectedValue(new Error('Database error')),
      });
      const { req, res } = createMocks({
        method: 'PUT',
        body: {
          status: 'maybe',
        },
      });

      // simulate authenticated user
      req.userId = 'userId123';

      await updateRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(500);
      expect(res._getJSONData()).toEqual({ message: 'Internal server error' });
    });
  });

  describe('DELETE /api/rsvp', () => {
    it('should return 405 if method is not DELETE', async () => {
      const { req, res } = createMocks({
        method: 'GET',
      });

      await deleteRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(405);
      expect(res._getJSONData()).toEqual({ message: 'Method Not Allowed' });
    });

    it('should return 404 if RSVP is not found', async () => {
      Rsvp.findById.mockResolvedValue(null);

      const { req, res } = createMocks({
        method: 'DELETE',
      });

      // simulate authenticated user
      req.userId = 'userId123';

      await deleteRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(404);
      expect(res._getJSONData()).toEqual({ message: 'RSVP not found' });
    });

    it('should return 200 if RSVP is deleted successfully', async () => {
      Rsvp.findById.mockResolvedValue({
        userId: 'userId123',
        status: 'maybe',
        eventId: '507f1f77bcf86cd799439021',
        deleteOne: jest.fn().mockResolvedValue({}),
      });

      const { req, res } = createMocks({
        method: 'DELETE',
      });

      // simulate authenticated user
      req.userId = 'userId123';

      await deleteRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(200);
      expect(res._getJSONData()).toEqual({ message: 'RSVP deleted' });
    });

    it('should return 500 if there is an internal server error', async () => {
      Rsvp.findById.mockRejectedValue(new Error('Database error'));

      const { req, res } = createMocks({
        method: 'DELETE',
      });

      // simulate authenticated user
      req.userId = 'userId123';

      await deleteRsvp(req, res, '507f1f77bcf86cd799439022');

      expect(res._getStatusCode()).toBe(500);
      expect(res._getJSONData()).toEqual({ message: 'Internal server error' });
    });
  });
});
