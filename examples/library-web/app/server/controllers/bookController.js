const Book = require('../models/Book');
const aiService = require('../services/aiService');

exports.list = async (req, res) => {
  const books = await Book.all();
  res.json(books);
};

exports.ask = async (req, res) => {
  const { question } = req.body;
  const books = await Book.all();
  const answer = await aiService.answer(question, books);
  res.json({ answer });
};
