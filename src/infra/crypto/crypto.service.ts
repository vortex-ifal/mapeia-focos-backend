import { createHmac } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import * as bcrypt from 'bcrypt';

@Injectable()
export class CryptoService {
  private readonly defaultSaltRounds = 10;
  private readonly cpfHashSecret =
    process.env.CPF_HASH_SECRET ??
    process.env.JWT_SECRET ??
    'mapeia-focos-cpf-hash-secret';

  async hash(plainText: string, saltRounds = this.defaultSaltRounds): Promise<string> {
    return bcrypt.hash(plainText, saltRounds);
  }

  async compare(plainText: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plainText, hash);
  }

  hashDeterministic(plainText: string): string {
    return createHmac('sha256', this.cpfHashSecret)
      .update(plainText.trim())
      .digest('hex');
  }
}
