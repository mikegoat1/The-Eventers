import { createMocks } from 'node-mocks-http';
import bcrypt from 'bcryptjs';
import loginHandler from '../src/pages/api/auth/login/index.js';
import User from '../src/models/User';

jest.mock('../src/lib/mongoose');
jest.mock('../src/models/User');
beforeAll(() => {
  process.env.JWT_SECRET = 'mocksecret';
});
describe('POST /api/auth/login', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return 405 if method is not POST', async () => {
    const { req, res } = createMocks({
      method: 'GET',
    });

    await loginHandler(req, res);

    expect(res.statusCode).toBe(405);
    expect(res._getData()).toContain('Method GET Not Allowed');
  });

  it('should return 400 if input is invalid', async () => {
    const { req, res } = createMocks({
      method: 'POST',
      body: {
        username: '',
        password: '',
      },
    });

    await loginHandler(req, res);

    expect(res.statusCode).toBe(400);
    expect(res._getJSONData()).toEqual({ message: 'Invalid credentials' });
  });

  it('should return 400 if user is not found', async () => {
    User.findOne.mockResolvedValue(null);

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        username: 'tester',
        password: 'resetpassword',
      },
    });

    await loginHandler(req, res);

    expect(res.statusCode).toBe(400);
    expect(res._getJSONData()).toEqual({ message: 'Invalid credentials' });
  });

  it('should return 400 if password does not match', async () => {
    User.findOne.mockResolvedValue({
      username: 'tester',
      password: 'hashedpassword',
    });
    bcrypt.compare = jest.fn().mockResolvedValue(false);

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        username: 'tester',
        password: 'wrongpassword',
      },
    });

    await loginHandler(req, res);

    expect(res.statusCode).toBe(400);
    expect(res._getJSONData()).toEqual({ message: 'Invalid credentials' });
  });

  it('should return 200 if login is successful', async () => {
    User.findOne.mockResolvedValue({
      _id: 'mockUserId',
      username: 'tester',
      password: 'hashedpassword',
      save: jest.fn().mockResolvedValue(true),
    });
    bcrypt.compare = jest.fn().mockResolvedValue(true);
    const { req, res } = createMocks({
      method: 'POST',
      body: { username: 'tester', password: 'testpassword' },
    });
    await loginHandler(req, res);
    expect(res.statusCode).toBe(200);
    const jsonData = JSON.parse(res._getData() || '{}'); // Safely parse fallback
    // Controller sets the token as a cookie and returns only the userId in the body
    expect(jsonData).toHaveProperty('userId', 'mockUserId');
    // ensure Set-Cookie header was set
    const headers = res._getHeaders();
    const hasSetCookie = Object.keys(headers).some(
      (k) =>
        k.toLowerCase() === 'set-cookie' || k.toLowerCase() === 'set-cookie'
    );
    expect(hasSetCookie).toBe(true);
  });

  it('should return 500 if there is a server error', async () => {
    User.findOne.mockRejectedValue(new Error('Server error'));

    const { req, res } = createMocks({
      method: 'POST',
      body: {
        username: 'tester',
        password: 'testpassword',
      },
    });

    await loginHandler(req, res);

    expect(res.statusCode).toBe(500);
    expect(res._getJSONData()).toEqual({ message: 'Server Error' });
  });
});
