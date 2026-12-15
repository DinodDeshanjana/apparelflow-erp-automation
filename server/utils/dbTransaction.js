import mongoose from 'mongoose';

/**
 * Executes an async callback inside a MongoDB transaction when running on a replica set,
 * or executes without a session on standalone MongoDB instances (falling back cleanly).
 */
export const runWithOptionalTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    // Standalone MongoDB instances throw code 20 / IllegalOperation for multi-document transactions
    const isUnsupportedTx =
      error?.code === 20 ||
      error?.codeName === 'IllegalOperation' ||
      /Transaction numbers are only allowed on a replica set/i.test(error?.message || '');

    if (isUnsupportedTx) {
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
};
