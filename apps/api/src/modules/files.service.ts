import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { ERROR_CODES, FileScanState } from '@smart-school/contracts';
import { AuthenticatedContext, DomainException } from '../common/http-envelope';
import { loadConfig } from '../config/env';
import { DatabaseService } from '../database/database.service';
import { AuditService } from './audit/audit.service';
import { signHmacHex, verifyHmacHex } from './auth/password.util';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'text/csv',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]);

const EICAR_TEST_SIGNATURE = 'X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*';

@Injectable()
export class FilesService {
  private readonly config = loadConfig();

  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  private scanBuffer(buffer: Buffer, mimeType: string, originalName: string): {
    verdict: FileScanState;
    details: Record<string, unknown>;
  } {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return { verdict: 'REJECTED', details: { reason: 'Disallowed MIME type' } };
    }
    const lower = originalName.toLowerCase();
    if (/\.(exe|bat|cmd|sh|ps1|js|mjs|vbs|dll)$/.test(lower)) {
      return { verdict: 'REJECTED', details: { reason: 'Disallowed executable extension' } };
    }
    const textPreview = buffer.toString('utf8', 0, Math.min(buffer.length, 4096));
    if (textPreview.includes(EICAR_TEST_SIGNATURE) || buffer.subarray(0, 2).toString('utf8') === 'MZ') {
      return {
        verdict: 'QUARANTINED',
        details: { reason: 'Malware/executable signature detected by sandbox scanner' }
      };
    }
    return { verdict: 'CLEAN', details: { scanner: 'sandbox-av-v1', clean: true } };
  }

  async uploadFile(
    auth: AuthenticatedContext,
    payload: {
      original_name: string;
      mime_type: string;
      content_base64: string;
      record_type: string;
      record_id: string;
      classification: 'PRIVATE' | 'RESTRICTED' | 'INTERNAL';
    },
    correlationId: string
  ) {
    const buffer = Buffer.from(payload.content_base64, 'base64');
    if (buffer.length === 0 || buffer.length > this.config.maxUploadBytes) {
      throw new DomainException(
        ERROR_CODES.VALIDATION_ERROR,
        `File size must be between 1 byte and ${this.config.maxUploadBytes} bytes.`,
        HttpStatus.BAD_REQUEST
      );
    }

    const scan = this.scanBuffer(buffer, payload.mime_type, payload.original_name);
    if (scan.verdict === 'REJECTED') {
      await this.audit.recordSecurity({
        schoolId: auth.schoolId,
        actorId: auth.userId,
        eventType: 'FILE_UPLOAD_REJECTED_UNSAFE_TYPE',
        severity: 'MEDIUM',
        details: { original_name: payload.original_name, mime_type: payload.mime_type },
        correlationId
      });
      throw new DomainException(
        ERROR_CODES.UNSAFE_FILE,
        'File type or extension is not permitted.',
        HttpStatus.BAD_REQUEST
      );
    }

    const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    const safeExt = path.extname(payload.original_name).replace(/[^a-zA-Z0-9.]/g, '') || '.bin';
    const storageKey = `${auth.schoolId}/${crypto.randomUUID()}${safeExt}`;
    const absPath = path.resolve(this.config.fileStorageDir, storageKey);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    fs.writeFileSync(absPath, buffer);

    const record = await this.db.transaction(async (tx) => {
      const fileRes = await tx.query<{ id: string }>(
        `INSERT INTO files (
          school_id, storage_key, original_name, mime_type, size_bytes,
          sha256_hash, scan_state, classification, uploaded_by
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *`,
        [
          auth.schoolId,
          storageKey,
          payload.original_name,
          payload.mime_type,
          buffer.length,
          sha256,
          scan.verdict,
          payload.classification,
          auth.userId
        ]
      );
      const file = fileRes.rows[0]!;

      await tx.query(
        `INSERT INTO file_links (file_id, record_type, record_id, access_scope)
         VALUES ($1, $2, $3, $4)`,
        [file.id, payload.record_type, payload.record_id, payload.classification]
      );
      await tx.query(
        `INSERT INTO scan_results (file_id, scanner_name, verdict, details)
         VALUES ($1, 'sandbox-av-v1', $2, $3)`,
        [file.id, scan.verdict, JSON.stringify(scan.details)]
      );

      await this.audit.recordAudit(
        {
          schoolId: auth.schoolId,
          actorId: auth.userId,
          actorRole: auth.role,
          action: scan.verdict === 'QUARANTINED' ? 'FILE_QUARANTINED' : 'FILE_UPLOADED',
          module: 'Files',
          recordType: 'file',
          recordId: file.id,
          updatedSummary: {
            original_name: payload.original_name,
            scan_state: scan.verdict,
            record_type: payload.record_type
          },
          correlationId
        },
        tx
      );
      return file;
    });

    if (scan.verdict === 'QUARANTINED') {
      throw new DomainException(
        ERROR_CODES.UNSAFE_FILE,
        'Uploaded file failed security scan and has been quarantined.',
        HttpStatus.UNPROCESSABLE_ENTITY
      );
    }

    return record;
  }

  async createSignedAccessUrl(auth: AuthenticatedContext, fileId: string) {
    const fileRes = await this.db.query<{
      id: string;
      school_id: string;
      original_name: string;
      mime_type: string;
      scan_state: FileScanState;
      uploaded_by: string;
    }>('SELECT * FROM files WHERE id = $1 AND school_id = $2', [fileId, auth.schoolId]);
    const file = fileRes.rows[0];
    if (!file) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'File not found.', HttpStatus.NOT_FOUND);
    }
    if (file.scan_state !== 'CLEAN') {
      throw new DomainException(
        ERROR_CODES.UNSAFE_FILE,
        `File cannot be downloaded (scan state: ${file.scan_state}).`,
        HttpStatus.FORBIDDEN
      );
    }

    const expiresAt = Math.floor(Date.now() / 1000) + 120;
    const payload = `${file.id}:${auth.userId}:${expiresAt}`;
    const sig = signHmacHex(payload, this.config.fileSigningSecret);

    return {
      file_id: file.id,
      original_name: file.original_name,
      expires_in_seconds: 120,
      download_path: `/v1/files/${file.id}/download?uid=${encodeURIComponent(auth.userId)}&expires=${expiresAt}&sig=${sig}`
    };
  }

  async readSignedFile(fileId: string, uid: string, expires: string, sig: string) {
    const expNum = Number(expires);
    if (!Number.isFinite(expNum) || expNum < Math.floor(Date.now() / 1000)) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Signed file URL expired.', HttpStatus.UNAUTHORIZED);
    }
    const payload = `${fileId}:${uid}:${expNum}`;
    if (!verifyHmacHex(payload, sig, this.config.fileSigningSecret)) {
      throw new DomainException(ERROR_CODES.UNAUTHORIZED, 'Invalid file access signature.', HttpStatus.UNAUTHORIZED);
    }

    const fileRes = await this.db.query<{
      storage_key: string;
      original_name: string;
      mime_type: string;
      scan_state: string;
    }>('SELECT storage_key, original_name, mime_type, scan_state FROM files WHERE id = $1', [fileId]);
    const file = fileRes.rows[0];
    if (!file || file.scan_state !== 'CLEAN') {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Clean file not available.', HttpStatus.NOT_FOUND);
    }

    const absPath = path.resolve(this.config.fileStorageDir, file.storage_key);
    if (!fs.existsSync(absPath)) {
      throw new DomainException(ERROR_CODES.NOT_FOUND, 'Stored file blob missing.', HttpStatus.NOT_FOUND);
    }

    return {
      buffer: fs.readFileSync(absPath),
      originalName: file.original_name,
      mimeType: file.mime_type
    };
  }
}
