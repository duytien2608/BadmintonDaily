import { Router } from 'express';
import { PrismaClient } from '@prisma/client';

export const authRouter = (prisma: PrismaClient) => {
  const router = Router();

  router.post('/login', async (req, res) => {
    try {
      const { name, level } = req.body;
      if (!name || !level) {
        return res.status(400).json({ error: 'Name and level are required' });
      }

      // Đăng nhập đơn giản: tìm hoặc tạo dựa trên tên
      let user = await prisma.user.findFirst({
        where: { name }
      });

      if (!user) {
        user = await prisma.user.create({
          data: {
            name,
            level,
            email: `${name.replace(/\s+/g, '').toLowerCase()}@mock.com`, // Mock email
            googleId: `mock-${Date.now()}-${Math.random()}` // Mock googleId
          }
        });
      } else {
        // Cập nhật trình độ nếu họ chọn lại trình độ khác
        if (user.level !== level) {
          user = await prisma.user.update({
            where: { id: user.id },
            data: { level }
          });
        }
      }

      res.json({ user });
    } catch (error) {
      console.error('Login error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });
  router.post('/login/google', async (req, res) => {
    try {
      const { email, name, avatar, googleId } = req.body;
      if (!email || !googleId) {
        return res.status(400).json({ error: 'Email and googleId are required' });
      }

      let user = await prisma.user.findUnique({
        where: { email }
      });

      if (!user) {
        // User không tồn tại -> Yêu cầu chọn trình độ
        return res.json({ 
          requireLevel: true, 
          tempUser: { email, name, avatar, googleId } 
        });
      }

      res.json({ user });
    } catch (error) {
      console.error('Google login error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/register/google', async (req, res) => {
    try {
      const { email, name, avatar, googleId, level } = req.body;
      if (!email || !googleId || !level) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      const user = await prisma.user.create({
        data: {
          email,
          name: name || 'Google User',
          avatar,
          googleId,
          level
        }
      });

      res.json({ user });
    } catch (error) {
      console.error('Google register error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.post('/update/profile', async (req, res) => {
    try {
      const { id, name, level } = req.body;
      if (!id) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      const user = await prisma.user.update({
        where: { id },
        data: { name, level }
      });

      res.json({ user });
    } catch (error) {
      console.error('Profile update error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  router.get('/history/:id', async (req, res) => {
    try {
      const { id } = req.params;
      
      const history = await prisma.sessionPlayer.findMany({
        where: { userId: id, session: { status: 'CLOSED' } },
        include: { session: true },
        orderBy: { session: { date: 'desc' } }
      });

      res.json({ history });
    } catch (error) {
      console.error('Fetch history error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  return router;
};
