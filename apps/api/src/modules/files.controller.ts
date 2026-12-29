import { Body, Controller, Get, Inject, Param, Post, Query, Req, Res } from '@nestjs/common';
import { Response } from 'express';
import { z } from 'zod';
import { PERMISSIONS, uuidSchema } from '@smart-school/contracts';
import { RequestWithContext } from '../common/http-envelope';
import { Public, RequirePermissions } from './auth/auth.guard';
import { FilesService } from './files.service';

const uploadSchema = z.object({
  original_name: z.string().trim().min(1).max(180),
  mime_type: z.string().trim().min(3).max(120),
  content_base64: z.string().min(4),
  record_type: z.string().trim().min(2).max(60),
  record_id: uuidSchema,
  classification: z.enum(['PRIVATE', 'RESTRICTED', 'INTERNAL']).default('PRIVATE')
});

@Controller('files')
export class FilesController {
  constructor(@Inject(FilesService) private readonly filesService: FilesService) {}

  @Post('upload')
  @RequirePermissions(PERMISSIONS.FILES_UPLOAD)
  async upload(@Body() body: unknown, @Req() req: RequestWithContext) {
    const parsed = uploadSchema.parse(body);
    return this.filesService.uploadFile(req.authUser!, parsed, req.correlationId ?? 'file-upload');
  }

  @Get(':id/access-url')
  @RequirePermissions(PERMISSIONS.FILES_DOWNLOAD)
  async getAccessUrl(@Param('id') id: string, @Req() req: RequestWithContext) {
    return this.filesService.createSignedAccessUrl(req.authUser!, uuidSchema.parse(id));
  }

  @Public()
  @Get(':id/download')
  async download(
    @Param('id') id: string,
    @Query('uid') uid: string,
    @Query('expires') expires: string,
    @Query('sig') sig: string,
    @Res() res: Response
  ) {
    const file = await this.filesService.readSignedFile(uuidSchema.parse(id), uid, expires, sig);
    res.setHeader('Content-Type', file.mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${file.originalName.replace(/"/g, '')}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(file.buffer);
  }
}
