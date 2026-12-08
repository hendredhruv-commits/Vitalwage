export type UserRole = 'ceo' | 'manager' | 'employee';

export type RiskLevel = 'GREEN' | 'AMBER' | 'RED';

export type SalaryStatus =
  | 'Scheduled'
  | 'Processing'
  | 'Partially Paid'
  | 'Paid'
  | 'Delayed'
  | 'Failed';

export type ReceivableBucket = 'collected' | 'expected' | 'overdue' | 'uncertain';

export type ExpenseCategory =
  | 'raw_material'
  | 'production'
  | 'admin'
  | 'utilities'
  | 'loan'
  | 'other';

export interface Company {
  companyId: string;
  name: string;
  industry: string;
  location: string;
  currency: 'INR';
  paydayOfMonth: number;
  totalHeadcount: number;
  monthlyCapacityUnits: number;
  updatedAt: string;
}

export interface AppUser {
  uid: string;
  companyId: string;
  email: string;
  displayName: string;
  title: string;
  role: UserRole;
  departmentId?: string;
  employeeId?: string;
  permissions: string[];
  isActive: boolean;
}

export interface Department {
  departmentId: string;
  companyId: string;
  name: string;
  managerUid: string;
  managerName: string;
  headcount: number;
  monthlyPayrollLiability: number;
  monthlyPayrollPaid: number;
  monthlyPayrollPending: number;
  salaryArrears: number;
  monthlyBudget: number;
  productionTargetUnits: number;
  actualProductionUnits: number;
  operationalEfficiencyPct: number;
}

export interface Employee {
  employeeId: string;
  companyId: string;
  departmentId: string;
  userUid?: string;
  empCode: string;
  name: string;
  designation: string;
  monthlySalary: number;
  joinDate: string;
  bankAccountMasked: string;
  status: 'active' | 'notice' | 'separated';
}

export interface PayrollCycle {
  payrollId: string;
  companyId: string;
  month: string; // e.g., "2026-12"
  monthLabel: string; // e.g., "December 2026"
  employeeCount: number;
  totalLiability: number;
  totalPaid: number;
  totalPending: number;
  totalArrears: number;
  affectedDelayedCount: number;
  paydayDate: string; // YYYY-MM-DD
  status: 'open' | 'partial' | 'completed';
  // Drivers for MoM comparison so total payroll drops aren't misread as individual cuts
  newHiresCount: number;
  newHiresPayrollImpact: number;
  separationsCount: number;
  separationsPayrollImpact: number;
  individualIncrementsImpact: number;
  individualReductionsImpact: number;
  individualReductionsCount: number;
}

export interface SalaryHistoryRecord {
  historyId: string;
  companyId: string;
  employeeId: string;
  previousSalary: number;
  newSalary: number;
  changeType: 'joining' | 'increment' | 'reduction' | 'adjustment';
  effectiveDate: string;
  reason: string;
  employeeMessage?: string;
  managerNote?: string;
  acknowledgedByManager?: boolean;
  approvedBy: string;
  legalReviewNote?: string;
  createdAt: string;
}

export interface SalaryPaymentRecord {
  paymentId: string;
  companyId: string;
  employeeId: string;
  departmentId: string;
  payrollId: string;
  month: string;
  monthLabel: string;
  grossSalary: number;
  amountPaid: number;
  amountPending: number;
  arrearsCarryover: number;
  status: SalaryStatus;
  verifiedExpectedDate?: string;
  paidAt?: string;
  remarks?: string;
}

export interface FinancialRecord {
  recordId: string;
  companyId: string;
  month: string;
  monthlyRevenue: number;
  actualCashCollected: number;
  availableCash: number;
  // Segregated actual cash vs planned reserve (never conflated)
  segregatedPayrollReserve: number;
  plannedPayrollReserve: number;
  // Non-payroll operating expenses (payroll tracked separately to prevent double counting)
  essentialOpEx: number;
  rawMaterialCost: number;
  productionOverhead: number;
  adminExpenses: number;
  rentAndUtilities: number;
  loanRepayments: number;
  otherCommitments: number;
  existingLiabilities: number;
  updatedAt: string;
}

export interface Invoice {
  invoiceId: string;
  companyId: string;
  invoiceNumber: string;
  customerName: string;
  amount: number;
  issueDate: string;
  dueDate: string;
  status: 'paid' | 'expected' | 'overdue' | 'disputed';
}

export interface Receivable {
  receivableId: string;
  companyId: string;
  invoiceId: string;
  invoiceNumber: string;
  customerName: string;
  amount: number;
  bucket: ReceivableBucket;
  expectedCollectionDate: string;
  daysOverdue: number;
  confidencePct: number;
}

export interface Expense {
  expenseId: string;
  companyId: string;
  departmentId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  isEssential: boolean;
  isPostponable: boolean;
  dueDate: string;
  status: 'due' | 'paid' | 'deferred';
}

export interface InventoryItem {
  itemId: string;
  companyId: string;
  departmentId: string;
  sku: string;
  name: string;
  type: 'raw_material' | 'finished_goods';
  quantityUnits: number;
  unitCost: number;
  usableForConfirmedOrdersUnits: number;
  reorderLevel: number;
  holdingCostMonthly: number;
}

export interface ProductionRecord {
  prodId: string;
  companyId: string;
  departmentId: string;
  month: string;
  capacityUnits: number;
  confirmedDemandUnits: number;
  currentProductionUnits: number;
  finishedGoodsInventoryUnits: number;
  usableFinishedGoodsUnits: number;
  rawMaterialInventoryValue: number;
  rawMaterialCostPerUnit: number;
  productionOverheadPerUnit: number;
  sellingPricePerUnit: number;
  plannedRawMaterialPurchases: number;
  supplierCommitmentMinimum: number;
  deliveryDeadline: string;
  efficiencyPct: number;
}

export interface RecoveryRecommendation {
  recId: string;
  companyId: string;
  source: 'rule_engine' | 'gemini_ai';
  problem: string;
  action: string;
  reason: string;
  priority: 'Critical' | 'High' | 'Medium';
  estimatedImpactInr: number;
  suggestedTimeline: string;
  departmentId: string;
  assignedPerson: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt: string;
}

export interface RecoveryAction {
  actionId: string;
  companyId: string;
  recommendationId: string;
  title: string;
  departmentId: string;
  ownerName: string;
  deadline: string;
  progressPct: number;
  status: 'open' | 'in_progress' | 'completed';
  estimatedImpactInr: number;
  actualCashCollectedInr: number;
  actualExpensesSavedInr: number;
  notes: string;
  updatedAt: string;
}

export interface PayrollAlert {
  alertId: string;
  companyId: string;
  payrollId: string;
  horizonDays: 30 | 15 | 7;
  riskLevel: RiskLevel;
  salaryPaymentDate: string;
  daysRemaining: number;
  payrollRequirement: number;
  projectedAvailableFunds: number;
  potentialShortage: number;
  mainReason: string;
  recommendedAction: string;
  aiExplanation?: string;
  createdAt: string;
}

export interface Announcement {
  announcementId: string;
  companyId: string;
  departmentId?: string;
  scope: 'company' | 'department';
  title: string;
  body: string;
  category: 'salary' | 'operations' | 'general';
  publishedBy: string;
  publishedByRole: UserRole;
  verifiedPayDate?: string;
  acknowledgedBy: string[];
  createdAt: string;
}

export interface GrievanceMessage {
  senderUid: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  timestamp: string;
}

export interface Grievance {
  grievanceId: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  departmentId: string;
  subject: string;
  category: 'Salary Delay' | 'Partial Payment' | 'Arrears Clarification' | 'Deduction Query' | 'General';
  description: string;
  status: 'submitted' | 'under_review' | 'escalated' | 'resolved';
  escalatedToCeo: boolean;
  messages: GrievanceMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface AppNotification {
  notificationId: string;
  companyId: string;
  recipientUid: string;
  targetRole?: UserRole;
  targetDepartmentId?: string;
  title: string;
  message: string;
  type: 'alert' | 'salary' | 'instruction' | 'grievance' | 'announcement';
  linkPath: string;
  read: boolean;
  createdAt: string;
}

export interface InstructionUpdate {
  authorName: string;
  text: string;
  timestamp: string;
}

export interface ManagementInstruction {
  instructionId: string;
  companyId: string;
  departmentId: string;
  title: string;
  directive: string;
  priority: 'Urgent' | 'High' | 'Normal';
  issuedBy: string;
  assignedManagerUid: string;
  assignedManagerName: string;
  dueDate: string;
  status: 'issued' | 'acknowledged' | 'in_progress' | 'completed';
  progressPct: number;
  updates: InstructionUpdate[];
  createdAt: string;
}

export interface WorkforceProposal {
  proposalId: string;
  companyId: string;
  departmentId: string;
  submittedBy: string;
  type: 'hiring' | 'salary_increment' | 'salary_reduction' | 'department_report';
  title: string;
  summary: string;
  monthlyFinancialImpactInr: number;
  targetEmployeeId?: string;
  proposedSalary?: number;
  status: 'pending' | 'approved' | 'rejected';
  ceoNote?: string;
  createdAt: string;
}

export interface ForecastScenarioAssumptions {
  scenarioId: string;
  companyId: string;
  name: string;
  presetType: 'optimistic' | 'realistic' | 'pessimistic' | 'custom';
  isSimulation: true;
  // Workforce & Salary Simulator inputs
  baseEmployeeCount: number;
  baseAverageSalary: number;
  newHiresCount: number;
  workforceReductionCount: number;
  salaryIncrementPct: number;
  salaryReductionPct: number;
  workforceChangeEffectiveMonth: number; // 1..6
  salaryChangeEffectiveMonth: number; // 1..6
  recruitmentCostPerHire: number;
  trainingAndOnboardingCostPerHire: number;
  separationNoticeCostPerEmployee: number;
  // Revenue & Expense inputs
  monthlyRevenueGrowthPct: number; // negative for monthly compounded decline
  revenueLevelShiftPct?: number; // one-time percentage level shift (e.g., -15 for a 15% revenue drop)
  revenueLevelShiftEffectiveMonth?: number; // 1..6 (defaults to 1)
  collectionEfficiencyPct: number; // % of monthly revenue collected in same month
  customerPaymentDelayMonths: number; // 0, 1, 2
  rawMaterialCostChangePct: number;
  productionCostChangePct: number;
  adminExpenseChangePct: number;
  newOrderMonthlyRevenueInr: number;
  newOrderEffectiveMonth: number;
  cancelledOrderMonthlyRevenueInr: number;
  cancelledOrderEffectiveMonth: number;
  additionalMonthlyCommitmentsInr: number;
  additionalCommitmentEffectiveMonth: number;
  createdBy: string;
  createdAt: string;
}

export interface ForecastMonthProjection {
  monthIndex: number; // 1..6
  monthLabel: string;
  projectedRevenue: number;
  expectedCashCollections: number;
  workforceStrength: number;
  totalMonthlyPayroll: number;
  averageEmployeeSalary: number;
  oneTimeWorkforceCosts: number; // recruitment + onboarding + separation
  rawMaterialExpenses: number;
  productionExpenses: number;
  administrativeExpenses: number;
  rentAndUtilities: number;
  loanRepayments: number;
  otherCommitments: number;
  totalExpenses: number;
  operatingSurplusOrDeficit: number;
  openingCashBalance: number;
  closingCashBalance: number;
  projectedReceivablesBalance: number;
  payrollCoveragePct: number;
  projectedSalaryFundingGap: number;
  financialRiskLevel: RiskLevel;
}

export interface ForecastResult {
  resultId: string;
  companyId: string;
  scenarioId: string;
  scenarioName: string;
  presetType: 'optimistic' | 'realistic' | 'pessimistic' | 'custom';
  months: ForecastMonthProjection[];
  overallRisk: RiskLevel;
  trajectory: 'Improving' | 'Stable' | 'Deteriorating';
  firstShortageMonth: number | null;
  firstShortageLabel: string | null;
  revenueChange6mPct: number;
  expenseChange6mPct: number;
  payrollChange6mPct: number;
  workforceChange6m: number;
  cumulativeOperatingSurplus: number;
  endingCashBalance: number;
  minPayrollCoveragePct: number;
  distressIndicators: string[];
  computedAt: string;
}

export interface AuditLog {
  logId: string;
  companyId: string;
  actorUid: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  timestamp: string;
}

export interface CompanyDataset {
  company: Company;
  users: AppUser[];
  departments: Department[];
  employees: Employee[];
  payrollCycles: PayrollCycle[];
  salaryHistory: SalaryHistoryRecord[];
  salaryPayments: SalaryPaymentRecord[];
  financialRecord: FinancialRecord;
  invoices: Invoice[];
  receivables: Receivable[];
  expenses: Expense[];
  inventory: InventoryItem[];
  productionRecord: ProductionRecord;
  recoveryRecommendations: RecoveryRecommendation[];
  recoveryActions: RecoveryAction[];
  payrollAlerts: PayrollAlert[];
  announcements: Announcement[];
  grievances: Grievance[];
  notifications: AppNotification[];
  managementInstructions: ManagementInstruction[];
  workforceProposals: WorkforceProposal[];
  forecastScenarios: ForecastScenarioAssumptions[];
  auditLogs: AuditLog[];
}
