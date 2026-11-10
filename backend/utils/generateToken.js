import jwt from 'jsonwebtoken';

const generateToken = (res, userId, tokenVersion = 0) => {
  const token = jwt.sign({ userId, tokenVersion }, process.env.JWT_SECRET, {
    expiresIn: '30d'
  });

  res.cookie('jwt', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || !!process.env.CLIENT_URL, 
    sameSite: (process.env.NODE_ENV === 'production' || !!process.env.CLIENT_URL) ? 'none' : 'strict',
    maxAge: 30 * 24 * 60 * 60 * 1000 // 30 days
  });
};

export default generateToken;
