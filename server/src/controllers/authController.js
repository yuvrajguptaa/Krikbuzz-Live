import { signupUser, loginUser } from '../services/authService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const signup = asyncHandler(async (req, res) => {
  const { name, email, password } = req.validatedBody;
  const result = await signupUser({ name, email, password });
  res.status(201).json(result);
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validatedBody;
  const result = await loginUser({ email, password });
  res.status(200).json(result);
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({ user: req.user.toJSON() });
});
