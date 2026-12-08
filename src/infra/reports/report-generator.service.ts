import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import type { OperationalReportReadModel } from '../../entities';

@Injectable()
export class ReportGeneratorService {
  private readonly dateFormatter = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'UTC',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  generateCsv(readModel: OperationalReportReadModel): Buffer {
    const rows: Array<Array<string | number | null>> = [
      ['Resumo', ''],
      ['Total de ocorrências', readModel.kpis.totalOccurrences],
      ['Taxa de resolução (%)', readModel.kpis.resolutionRate],
      [
        'Tempo médio de atendimento (horas)',
        readModel.kpis.averageAttendanceHours ?? '',
      ],
      [
        'Tempo médio de resolução (horas)',
        readModel.kpis.averageResolutionHours ?? '',
      ],
      [],
      ['Distribuição por status', 'Quantidade'],
      ...readModel.statusDistribution.map((item) => [item.name, item.count]),
      [],
      ['Evolução semanal', 'Quantidade'],
      ...readModel.weeklyEvolution.map((item) => [item.label, item.count]),
      [],
      [
        'Protocolo',
        'Status',
        'Prioridade',
        'Data de criação',
        'Data de resolução',
      ],
      ...readModel.records.map((item) => [
        item.protocol,
        item.statusName,
        item.priority ?? '',
        item.createdAt.toISOString(),
        item.resolvedAt?.toISOString() ?? '',
      ]),
    ];

    const csv = rows
      .map((row) =>
        row
          .map((value) => this.escapeCsv(value == null ? '' : String(value)))
          .join(';'),
      )
      .join('\r\n');

    return Buffer.from(`\ufeff${csv}`, 'utf8');
  }

  async generatePdf(
    readModel: OperationalReportReadModel,
  ): Promise<Buffer> {
    return new Promise<Buffer>((resolve, reject) => {
      const document = new PDFDocument({ margin: 50 });
      const chunks: Buffer[] = [];

      document.on('data', (chunk: Buffer) => chunks.push(chunk));
      document.on('end', () => resolve(Buffer.concat(chunks)));
      document.on('error', reject);

      const writeDocument = async (): Promise<void> => {
        document.fontSize(18).text('Relatório operacional - Mapeia Focos');
        document.moveDown();
        document.fontSize(12).text(
          `Total de ocorrências: ${readModel.kpis.totalOccurrences}`,
        );
        document.text(
          `Taxa de resolução: ${readModel.kpis.resolutionRate}%`,
        );
        document.text(
          `Tempo médio de atendimento: ${readModel.kpis.averageAttendanceHours ?? 'Não disponível'} horas`,
        );
        document.text(
          `Tempo médio de resolução: ${readModel.kpis.averageResolutionHours ?? 'Não disponível'} horas`,
        );

        document.moveDown().fontSize(14).text('Distribuição por status');
        document.fontSize(11);
        for (const item of readModel.statusDistribution) {
          document.text(`${item.name}: ${item.count}`);
        }

        document.moveDown().fontSize(14).text('Evolução semanal');
        document.fontSize(11);
        for (const item of readModel.weeklyEvolution) {
          document.text(`${item.label}: ${item.count}`);
        }

        document.moveDown().fontSize(14).text('Ocorrências');
        document.fontSize(9);
        for (const [index, item] of readModel.records.entries()) {
          document.text(
            `${item.protocol} | ${item.statusName} | ${item.priority ?? 'Sem prioridade'} | ${this.formatDate(item.createdAt)} | ${item.resolvedAt ? this.formatDate(item.resolvedAt) : 'Não resolvida'}`,
          );
          if ((index + 1) % 200 === 0) {
            await new Promise<void>((resume) => setImmediate(resume));
          }
        }

        document.end();
      };

      void writeDocument().catch(reject);
    });
  }

  private escapeCsv(value: string): string {
    let safe = value;
    if (/^[\t\r\n ]*[=+\-@]/.test(safe) || /^[\t\r\n]/.test(safe)) {
      safe = `'${safe}`;
    }
    return `"${safe.replace(/"/g, '""')}"`;
  }

  private formatDate(value: Date): string {
    return this.dateFormatter.format(value);
  }
}
