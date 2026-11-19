import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { ObjectId } from 'mongodb';
import { connectToDatabase } from '../lib/mongodb.js';
import { requireAuth } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';

const router = Router();

// Allowed file extensions and mime types for event posters and circulars
const ALLOWED_MIME_TYPES = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'application/pdf',
];

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

// Helper to determine department code for directory structure
async function getDepartmentCode(req: Request): Promise<string> {
  try {
    const { db } = await connectToDatabase();

    // If query or header specifies department code (e.g. from Admin booking form)
    const headerDept = (req.headers['x-department-code'] as string) || (req.query.deptCode as string);
    if (headerDept && /^[a-zA-Z0-9_-]+$/.test(headerDept)) {
      return headerDept.toUpperCase().trim();
    }

    if (req.user?.role === ROLES.SUPER_ADMIN) {
      return 'ADMIN';
    }

    if (req.user?.departmentId) {
      const dept = await db.collection('departments').findOne({
        _id: new ObjectId(req.user.departmentId),
      });
      if (dept && dept.code) {
        return dept.code.toUpperCase().trim();
      }
    }
  } catch (err) {
    console.error('Error resolving department code for upload:', err);
  }
  return 'GENERAL';
}

const storage = multer.diskStorage({
  destination: async (req, _file, cb) => {
    try {
      const deptCode = await getDepartmentCode(req);
      const targetDir = path.resolve(process.cwd(), 'server/uploads/documents', deptCode);
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }
      cb(null, targetDir);
    } catch (err: any) {
      cb(err, '');
    }
  },
  filename: async (req, file, cb) => {
    try {
      const deptCode = await getDepartmentCode(req);
      const ext = path.extname(file.originalname).toLowerCase() || '.png';
      const cleanDept = deptCode.toLowerCase();
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
      const safeFilename = `${cleanDept}-doc-${uniqueSuffix}${ext}`;
      cb(null, safeFilename);
    } catch (err: any) {
      cb(err, file.originalname);
    }
  },
});

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file format. Only PNG, JPG, WEBP images and PDF documents are permitted.'));
  }
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
  fileFilter,
});

// POST /api/upload/document
router.post(
  '/document',
  requireAuth,
  (req: Request, res: Response, next: NextFunction) => {
    upload.single('file')(req, res, (err: any) => {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            success: false,
            error: {
              code: 'FILE_TOO_LARGE',
              message: 'File size exceeds maximum permitted limit of 10 MB.',
            },
          });
          return;
        }
        res.status(400).json({
          success: false,
          error: {
            code: 'UPLOAD_ERROR',
            message: err.message || 'File upload failed. Ensure a valid document or image is provided.',
          },
        });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: {
            code: 'FILE_REQUIRED',
            message: 'No file was uploaded. Supporting event document or poster is required.',
          },
        });
        return;
      }

      const deptCode = await getDepartmentCode(req);
      const relativeUrl = `/uploads/documents/${deptCode}/${req.file.filename}`;

      res.status(200).json({
        success: true,
        data: {
          originalName: req.file.originalname,
          filename: `${deptCode}/${req.file.filename}`,
          mimeType: req.file.mimetype,
          size: req.file.size,
          url: relativeUrl,
          uploadedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
