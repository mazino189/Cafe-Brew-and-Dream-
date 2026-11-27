import { DrinkRecipeModel, EvaluationOutput, NPCPersonalityModel, ShiftType } from '../core/engines';
import { StartupConfig, UpgradeItem } from '../core/data';
import { CustomerOrderRecord, InteractionWorldState } from '../interaction/types';

export type ExpressionType =
  | 'neutral'
  | 'curious'
  | 'happy'
  | 'delighted'
  | 'focused'
  | 'impatient'
  | 'annoyed'
  | 'skeptical';

export type ActorBehaviorState =
  | 'entering'
  | 'queuing'
  | 'ordering'
  | 'walking_to_seat'
  | 'seated_sipping'
  | 'reacting'
  | 'leaving';

export type CameraPresetId = 'overview' | 'counter' | 'patio' | 'closeup';

export interface ActiveOrderTicket3D {
  ticketId: string;
  orderNumber: string;
  npc: NPCPersonalityModel;
  recipeId: string;
  size: 'M' | 'L';
  sugarNote: string;
  iceNote: string;
  waitSeconds: number;
  extraItemIds: string[];
}

export interface ServedResult3D {
  ticketId?: string;
  archetypeId?: string;
  npcName: string;
  drinkName: string;
  recipeId?: string;
  evalOutput: EvaluationOutput;
  revenue: number;
  cogs: number;
  servedAt?: number;
}

export interface Cafe3DSceneProps {
  orderQueue: ActiveOrderTicket3D[];
  selectedTicketId: string;
  recipes: DrinkRecipeModel[];
  lastServedResult: ServedResult3D | null;
  currentShift: ShiftType;
  upgrades: UpgradeItem[];
  startupConfig: StartupConfig;
  isPaused: boolean;
  interactionWorld?: InteractionWorldState;
  ingredientsRemaining?: Record<string, number>;
  currentSimMinute?: number;
  onConsumeRecipeIngredients?: (recipeId: string) => boolean;
  onAddIngredientStock?: (ingredientId: string, units: number) => void;
  onRecordServicePayment?: (
    amountVND: number,
    tipVND: number,
    description: string,
    idempotencyKey: string
  ) => boolean;
  onRecordServiceEvaluation?: (
    order: CustomerOrderRecord,
    stars: number,
    feedbackQuote: string
  ) => void;
  onNotify?: (msg: string) => void;
  onSelectTicket: (ticketId: string) => void;
  onServeQuick: (ticketId: string) => void;
  onOpenBarista: (ticketId: string) => void;
  onSpawnCustomer: () => void;
}

export interface ExpressionMeta {
  id: ExpressionType;
  label: string;
  shortDesc: string;
  colorHex: string;
}

export const EXPRESSION_META: Record<ExpressionType, ExpressionMeta> = {
  neutral: {
    id: 'neutral',
    label: 'Thư thái',
    shortDesc: 'Trạng thái bình thường',
    colorHex: '#6b4226',
  },
  curious: {
    id: 'curious',
    label: 'Hào hứng gọi món',
    shortDesc: 'Đang xem thực đơn tại quầy',
    colorHex: '#8a57ea',
  },
  happy: {
    id: 'happy',
    label: 'Hài lòng',
    shortDesc: 'Ưng ý hương vị & phục vụ',
    colorHex: '#39693b',
  },
  delighted: {
    id: 'delighted',
    label: 'Mê mẩn 5 sao',
    shortDesc: 'Cực kỳ ấn tượng với ly nước',
    colorHex: '#2e7d32',
  },
  focused: {
    id: 'focused',
    label: 'Chăm chú',
    shortDesc: 'Đang thưởng thức hoặc làm việc',
    colorHex: '#4f5d75',
  },
  impatient: {
    id: 'impatient',
    label: 'Sốt ruột',
    shortDesc: 'Bắt đầu thấy chờ hơi lâu',
    colorHex: '#d9822b',
  },
  annoyed: {
    id: 'annoyed',
    label: 'Bực bội',
    shortDesc: 'Chờ quá lâu hoặc đồ uống lệch vị',
    colorHex: '#C84B31',
  },
  skeptical: {
    id: 'skeptical',
    label: 'Soi kỹ tính',
    shortDesc: 'Đang đánh giá tỉ mỉ quầy & ly nước',
    colorHex: '#7b3904',
  },
};

export const EXPRESSION_ORDER: ExpressionType[] = [
  'delighted',
  'happy',
  'curious',
  'focused',
  'skeptical',
  'impatient',
  'annoyed',
  'neutral',
];

export interface InspectedActorInfo {
  actorId: string;
  ticketId: string | null;
  archetypeId: string;
  name: string;
  roleLabel: string;
  badgeText: string;
  behaviorState: ActorBehaviorState;
  liveExpression: ExpressionType;
  activeExpression: ExpressionType;
  quote: string;
  drinkName: string;
  patiencePct: number | null;
  remainingSeconds: number | null;
  orderNumber: string | null;
  lastStars: number | null;
}
