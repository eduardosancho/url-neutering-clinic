import express, { Request, Response } from 'express';
import { PrismaClient } from '.prisma/client/client';
import 'dotenv/config';

const app = express();
const prisma = new PrismaClient();

// Middleware to parse JSON bodies
app.use(express.json());

// Generate a random URL-safe code (6-8 characters)
function generateCode(length: number = 7): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Validate URL
function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

// Generate unique code
async function generateUniqueCode(customCode?: string): Promise<string> {
  if (customCode) {
    // Validate custom code is URL-safe
    if (!/^[A-Za-z0-9_-]+$/.test(customCode)) {
      throw new Error('Custom code must contain only URL-safe characters (A-Z, a-z, 0-9, _, -)');
    }
    
    // Check if custom code already exists
    const existing = await prisma.link.findUnique({
      where: { code: customCode }
    });
    
    if (existing) {
      throw new Error('Custom code already exists');
    }
    
    return customCode;
  }
  
  // Generate random code and ensure uniqueness
  let code: string;
  let isUnique = false;
  let attempts = 0;
  const maxAttempts = 10;
  
  while (!isUnique && attempts < maxAttempts) {
    code = generateCode();
    const existing = await prisma.link.findUnique({
      where: { code }
    });
    if (!existing) {
      isUnique = true;
    }
    attempts++;
  }
  
  if (!isUnique) {
    throw new Error('Failed to generate unique code');
  }
  
  return code!;
}

// Get base URL from request
function getBaseUrl(req: Request): string {
  const protocol = req.protocol;
  const host = req.get('host');
  return `${protocol}://${host}`;
}

// POST /api/links - Create short link
app.post('/api/links', async (req: Request, res: Response) => {
  try {
    const { url, code: customCode, expiresInDays } = req.body;
    
    // Validate URL
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'URL is required' });
    }
    
    if (!isValidUrl(url)) {
      return res.status(400).json({ error: 'Invalid URL. Must be a valid http:// or https:// URL' });
    }
    
    // Generate unique code
    let code: string;
    try {
      code = await generateUniqueCode(customCode);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
    
    // Calculate expiry date if provided
    let expiresAt: Date | null = null;
    if (expiresInDays && typeof expiresInDays === 'number' && expiresInDays > 0) {
      expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + expiresInDays);
    }
    
    // Create link in database
    const link = await prisma.link.create({
      data: {
        code,
        url,
        ...(expiresAt && { expiresAt })
      }
    });
    
    // Build short URL
    const baseUrl = getBaseUrl(req);
    const shortUrl = `${baseUrl}/${code}`;
    
    // Return response in exact format
    res.json({
      code: link.code,
      url: link.url,
      shortUrl
    });
  } catch (error) {
    console.error('Error creating link:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /:code - Redirect to original URL
app.get('/:code', async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    
    const link = await prisma.link.findUnique({
      where: { code }
    });
    
    if (!link) {
      return res.status(404).json({ error: 'Not found' });
    }
    
    // Check if link has expired
    if (link.expiresAt && link.expiresAt < new Date()) {
      return res.status(410).json({ error: 'Link has expired' });
    }
    
    // Increment visit count
    await prisma.link.update({
      where: { code },
      data: { visits: { increment: 1 } }
    });
    
    // Redirect with 302 status
    res.redirect(302, link.url);
  } catch (error) {
    console.error('Error redirecting:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/links/:code - Get link details
app.get('/api/links/:code', async (req: Request, res: Response) => {
  try {
    const { code } = req.params;
    
    const link = await prisma.link.findUnique({
      where: { code }
    });
    
    if (!link) {
      return res.status(404).json({ error: 'Not found' });
    }
    
    res.json({
      code: link.code,
      url: link.url,
      visits: link.visits,
      createdAt: link.createdAt
    });
  } catch (error) {
    console.error('Error fetching link:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});

