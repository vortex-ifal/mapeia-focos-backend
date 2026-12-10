import { InspectionResult, InspectionStatus } from './inspection.enum';
import { InspectionProps } from './inspection.props';

/**
 * Entidade de domínio que representa uma vistoria em campo associada a uma ocorrência.
 */
export class InspectionEntity {
  private readonly _id?: string;
  private readonly _occurrenceId: string;
  private readonly _agentId: string;
  private readonly _status: InspectionStatus;
  private readonly _condition: string | null;
  private readonly _actionsTaken: string | null;
  private readonly _notes: string | null;
  private readonly _result: InspectionResult | null;
  private readonly _clientRequestId: string | null;
  private readonly _inspectedAt?: Date;
  private readonly _receivedAt?: Date;

  constructor(props: InspectionProps) {
    this._id = props.id;
    this._occurrenceId = props.occurrenceId;
    this._agentId = props.agentId;
    this._status = props.status;
    this._condition = props.condition ?? null;
    this._actionsTaken = props.actionsTaken ?? null;
    this._notes = props.notes ?? null;
    this._result = props.result ?? null;
    this._clientRequestId = props.clientRequestId ?? null;
    this._inspectedAt = props.inspectedAt;
    this._receivedAt = props.receivedAt;
  }

  get id(): string | undefined {
    return this._id;
  }

  get occurrenceId(): string {
    return this._occurrenceId;
  }

  get agentId(): string {
    return this._agentId;
  }

  get status(): InspectionStatus {
    return this._status;
  }

  get condition(): string | null {
    return this._condition;
  }

  get actionsTaken(): string | null {
    return this._actionsTaken;
  }

  get notes(): string | null {
    return this._notes;
  }

  get result(): InspectionResult | null {
    return this._result;
  }

  get clientRequestId(): string | null {
    return this._clientRequestId;
  }

  get inspectedAt(): Date | undefined {
    return this._inspectedAt;
  }

  get receivedAt(): Date | undefined {
    return this._receivedAt;
  }

  shouldResolveOccurrence(): boolean {
    return (
      this._status === InspectionStatus.COMPLETED &&
      this._result === InspectionResult.FOCUS_ELIMINATED
    );
  }

  requiresRescheduling(): boolean {
    if (this._status !== InspectionStatus.COMPLETED || !this._result) {
      return false;
    }

    return (
      this._result === InspectionResult.PROPERTY_CLOSED ||
      this._result === InspectionResult.RESIDENT_REFUSED ||
      this._result === InspectionResult.ABANDONED_PROPERTY ||
      this._result === InspectionResult.RETURN_REQUIRED
    );
  }

  matchesCompletionPayload(other: InspectionEntity): boolean {
    const sameTimestamp =
      this._inspectedAt !== undefined &&
      other.inspectedAt !== undefined &&
      this._inspectedAt.getTime() === other.inspectedAt.getTime();

    return (
      this._occurrenceId === other.occurrenceId &&
      this._agentId === other.agentId &&
      this._status === InspectionStatus.COMPLETED &&
      this._condition === other.condition &&
      this._actionsTaken === other.actionsTaken &&
      this._notes === other.notes &&
      this._result === other.result &&
      sameTimestamp
    );
  }
}
