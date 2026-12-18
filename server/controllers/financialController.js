import FinancialTransaction, {
  TRANSACTION_TYPES,
  INCOME_CATEGORIES,
  EXPENSE_CATEGORIES,
} from '../models/FinancialTransaction.js';
import { ApiError, asyncHandler } from '../utils/ApiError.js';
import { generateCode } from '../utils/idGenerator.js';

const validateCategory = (type, category) => {
  const allowed = type === 'Income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  if (!allowed.includes(category)) {
    throw new ApiError(400, `Category "${category}" is not valid for ${type} transactions`);
  }
};

export const getTransactions = asyncHandler(async (req, res) => {
  const { search, type, category, department } = req.query;
  const filter = {};

  if (type && type !== 'All') filter.type = type;
  if (category && category !== 'All') filter.category = category;
  if (department && department !== 'All') filter.department = department;

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { transactionId: regex },
      { category: regex },
      { reference: regex },
      { description: regex },
      { recordedBy: regex },
    ];
  }

  const transactions = await FinancialTransaction.find(filter).sort({
    transactionDate: -1,
    createdAt: -1,
  });

  res.status(200).json({
    success: true,
    count: transactions.length,
    data: transactions,
  });
});

export const getTransactionById = asyncHandler(async (req, res) => {
  const transaction = await FinancialTransaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError(404, 'Financial transaction not found');
  }

  res.status(200).json({
    success: true,
    data: transaction,
  });
});

export const createTransaction = asyncHandler(async (req, res) => {
  const {
    transactionId,
    type,
    category,
    amount,
    transactionDate,
    department = 'Finance & Admin',
    reference = '',
    description = '',
    recordedBy = '',
  } = req.body;

  if (!TRANSACTION_TYPES.includes(type)) {
    throw new ApiError(400, `Invalid transaction type: ${type}`);
  }
  validateCategory(type, category);

  const parsedAmount = Number(amount);
  if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
    throw new ApiError(400, 'Amount must be a number greater than 0');
  }

  const transaction = await FinancialTransaction.create({
    transactionId: transactionId || generateCode('FIN'),
    type,
    category,
    amount: parsedAmount,
    transactionDate: transactionDate || new Date(),
    department,
    reference,
    description,
    recordedBy,
  });

  res.status(201).json({
    success: true,
    message: 'Financial transaction created successfully',
    data: transaction,
  });
});

export const updateTransaction = asyncHandler(async (req, res) => {
  const transaction = await FinancialTransaction.findById(req.params.id);
  if (!transaction) {
    throw new ApiError(404, 'Financial transaction not found');
  }

  const { type, category, amount, transactionDate, department, reference, description, recordedBy } =
    req.body;

  const nextType = type !== undefined ? type : transaction.type;
  if (type !== undefined && !TRANSACTION_TYPES.includes(type)) {
    throw new ApiError(400, `Invalid transaction type: ${type}`);
  }
  if (category !== undefined || type !== undefined) {
    validateCategory(nextType, category !== undefined ? category : transaction.category);
  }
  if (amount !== undefined) {
    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      throw new ApiError(400, 'Amount must be a number greater than 0');
    }
    transaction.amount = parsedAmount;
  }

  if (type !== undefined) transaction.type = type;
  if (category !== undefined) transaction.category = category;
  if (transactionDate !== undefined) transaction.transactionDate = transactionDate;
  if (department !== undefined) transaction.department = department;
  if (reference !== undefined) transaction.reference = reference;
  if (description !== undefined) transaction.description = description;
  if (recordedBy !== undefined) transaction.recordedBy = recordedBy;

  await transaction.save();

  res.status(200).json({
    success: true,
    message: 'Financial transaction updated successfully',
    data: transaction,
  });
});

export const deleteTransaction = asyncHandler(async (req, res) => {
  const transaction = await FinancialTransaction.findByIdAndDelete(req.params.id);
  if (!transaction) {
    throw new ApiError(404, 'Financial transaction not found');
  }

  res.status(200).json({
    success: true,
    message: 'Financial transaction deleted successfully',
  });
});

export const getFinancialSummary = asyncHandler(async (req, res) => {
  const [totals, byCategory, counts] = await Promise.all([
    FinancialTransaction.aggregate([
      { $group: { _id: '$type', total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    FinancialTransaction.aggregate([
      {
        $group: {
          _id: { type: '$type', category: '$category' },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.type': 1, total: -1 } },
    ]),
    FinancialTransaction.countDocuments(),
  ]);

  const totalIncome = totals.find((t) => t._id === 'Income')?.total || 0;
  const totalExpense = totals.find((t) => t._id === 'Expense')?.total || 0;

  res.status(200).json({
    success: true,
    data: {
      totalIncome: Math.round(totalIncome * 100) / 100,
      totalExpense: Math.round(totalExpense * 100) / 100,
      netBalance: Math.round((totalIncome - totalExpense) * 100) / 100,
      transactionCount: counts,
      incomeCount: totals.find((t) => t._id === 'Income')?.count || 0,
      expenseCount: totals.find((t) => t._id === 'Expense')?.count || 0,
      categoryBreakdown: byCategory.map((c) => ({
        type: c._id.type,
        category: c._id.category,
        total: Math.round(c.total * 100) / 100,
        count: c.count,
      })),
    },
  });
});
