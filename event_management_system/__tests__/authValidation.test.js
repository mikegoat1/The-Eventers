import { createMocks } from 'node-mocks-http';
import bcrypt from 'bcryptjs';
import { login, register } from '../src/controllers/authControllers';
import User from '../src/models/User';

jest.mock('../src/lib/mongoose');
jest.mock('../src/models/User');

const call = async (handler, body) => {
  const { req, res } = createMocks({ method: 'POST', body });
  await handler(req, res);
  return res;
};

describe('auth input checks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.JWT_SECRET = 'mocksecret';
  });

  it.each([
    [{}, 'Username must be at least 3 characters'],
    [
      { username: { $ne: null }, password: 'password123' },
      'Username must be at least 3 characters',
    ],
    [
      { username: 'tester', password: 'short' },
      'Password must be at least 6 characters',
    ],
  ])('register rejects %j', async (body, message) => {
    const res = await call(register, body);

    expect(res._getStatusCode()).toBe(400);
    expect(res._getJSONData()).toEqual({ message });
    expect(User.findOne).not.toHaveBeenCalled();
  });

  it('login rejects values that are not text', async () => {
    const res = await call(login, { username: 'tester', password: { a: 1 } });

    expect(res._getStatusCode()).toBe(400);
    expect(User.findOne).not.toHaveBeenCalled();
  });

  it('accepts a password made of spaces, as registration does', async () => {
    const password = '      ';
    User.findOne.mockResolvedValue({
      _id: 'userId',
      password: await bcrypt.hash(password, 4),
    });

    const res = await call(login, { username: 'tester', password });

    expect(res._getStatusCode()).toBe(200);
  });

  it('reports a username taken by a simultaneous sign-up', async () => {
    User.findOne.mockResolvedValue(null);
    User.prototype.save = jest.fn().mockRejectedValue({ code: 11000 });

    const res = await call(register, {
      username: 'tester',
      password: 'password123',
    });

    expect(res._getStatusCode()).toBe(400);
    expect(res._getJSONData()).toEqual({ message: 'User already exists' });
  });
});
