import mongoose from 'mongoose';
import connectToDatabase from '../src/lib/mongoose';

jest.mock('mongoose', () => ({ connect: jest.fn() }));

describe('connectToDatabase', () => {
  it('retries after a failed connection', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mongoose.connect
      .mockRejectedValueOnce(new Error('database unavailable'))
      .mockResolvedValueOnce('connection');

    await expect(connectToDatabase()).rejects.toThrow('database unavailable');
    await expect(connectToDatabase()).resolves.toBe('connection');
    expect(mongoose.connect).toHaveBeenCalledTimes(2);
  });
});
