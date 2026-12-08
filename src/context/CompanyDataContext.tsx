import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  Announcement,
  AppUser,
  AuditLog,
  CompanyDataset,
  FinancialRecord,
  ForecastScenarioAssumptions,
  Grievance,
  InventoryItem,
  ManagementInstruction,
  ProductionRecord,
  Receivable,
  RecoveryAction,
  RecoveryRecommendation,
  WorkforceProposal,
} from '../types/domain';
import { demoRepository } from '../services/repository/DemoRepository';
import { calculateSalaryProtection } from '../engines/salaryProtectionEngine';
import { calculatePayrollComparison } from '../engines/payrollComparisonEngine';
import { buildPayrollAlertsFromHorizons, evaluatePayrollRiskHorizons } from '../engines/payrollRiskEngine';
import { simulateProductionScenarios } from '../engines/productionEngine';

interface CompanyDataContextValue {
  dataset: CompanyDataset;
  storageMode: 'demo' | 'firebase';
  currentPayroll: CompanyDataset['payrollCycles'][number];
  previousPayroll: CompanyDataset['payrollCycles'][number];
  salaryProtection: ReturnType<typeof calculateSalaryProtection>;
  payrollComparison: ReturnType<typeof calculatePayrollComparison>;
  payrollRiskHorizons: ReturnType<typeof evaluatePayrollRiskHorizons>;
  productionScenarios: ReturnType<typeof simulateProductionScenarios>;
  resetDemoData: () => void;
  updateFinancialRecord: (patch: Partial<FinancialRecord>, actor: AppUser) => void;
  updateReceivableBucket: (
    receivableId: string,
    bucket: Receivable['bucket'],
    actor: AppUser
  ) => void;
  updateProductionRecord: (patch: Partial<ProductionRecord>, actor: AppUser) => void;
  updateInventoryItem: (itemId: string, patch: Partial<InventoryItem>, actor: AppUser) => void;
  deferExpense: (expenseId: string, actor: AppUser) => void;
  addRecoveryRecommendations: (recs: RecoveryRecommendation[], actor: AppUser) => void;
  decideRecommendation: (
    recId: string,
    decision: 'accepted' | 'rejected',
    actor: AppUser
  ) => void;
  updateRecoveryAction: (
    actionId: string,
    patch: Partial<RecoveryAction>,
    actor: AppUser
  ) => void;
  publishAnnouncement: (
    input: Omit<Announcement, 'announcementId' | 'companyId' | 'acknowledgedBy' | 'createdAt'>,
    actor: AppUser
  ) => void;
  acknowledgeAnnouncement: (announcementId: string, actor: AppUser) => void;
  issueInstruction: (
    input: Omit<
      ManagementInstruction,
      'instructionId' | 'companyId' | 'status' | 'progressPct' | 'updates' | 'createdAt'
    >,
    actor: AppUser
  ) => void;
  updateInstruction: (
    instructionId: string,
    status: ManagementInstruction['status'],
    progressPct: number,
    note: string,
    actor: AppUser
  ) => void;
  submitGrievance: (
    input: {
      employeeId: string;
      employeeName: string;
      departmentId: string;
      subject: string;
      category: Grievance['category'];
      description: string;
    },
    actor: AppUser
  ) => void;
  respondToGrievance: (
    grievanceId: string,
    text: string,
    nextStatus: Grievance['status'],
    escalateToCeo: boolean,
    actor: AppUser
  ) => void;
  submitWorkforceProposal: (
    input: Omit<WorkforceProposal, 'proposalId' | 'companyId' | 'status' | 'createdAt'>,
    actor: AppUser
  ) => void;
  reviewWorkforceProposal: (
    proposalId: string,
    status: 'approved' | 'rejected',
    ceoNote: string,
    actor: AppUser
  ) => void;
  approveEmployeeSalaryChange: (params: {
    employeeId: string;
    newSalary: number;
    changeType: 'increment' | 'reduction' | 'adjustment';
    reason: string;
    employeeMessage?: string;
    legalReviewNote?: string;
    proposalId?: string;
    actor: AppUser;
  }) => void;
  addManagerSalaryNote: (params: {
    historyId: string;
    managerNote: string;
    actor: AppUser;
  }) => void;
  saveForecastScenario: (scenario: ForecastScenarioAssumptions, actor: AppUser) => void;
  deleteForecastScenario: (scenarioId: string) => void;
  recordAuditLog: (entry: Omit<AuditLog, 'logId' | 'companyId' | 'timestamp'>) => void;
  markNotificationRead: (notificationId: string) => void;
}

const CompanyDataContext = createContext<CompanyDataContextValue | undefined>(undefined);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function CompanyDataProvider({ children }: { children: React.ReactNode }) {
  const [dataset, setDataset] = useState<CompanyDataset>(() => demoRepository.loadDataset());

  // Sync changes in real time if Admin, Management, and Employee portals are open in separate browser tabs
  useEffect(() => {
    const handleStorageSync = () => {
      setDataset(demoRepository.loadDataset());
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, []);

  const commit = (updater: (prev: CompanyDataset) => CompanyDataset) => {
    setDataset((prev) => {
      const next = updater(prev);
      demoRepository.saveDataset(next);
      return next;
    });
  };

  const appendAudit = (
    prev: CompanyDataset,
    actor: AppUser,
    action: string,
    targetCollection: string,
    targetId: string,
    summary: string
  ): AuditLog[] => {
    const entry: AuditLog = {
      logId: makeId('aud'),
      companyId: prev.company.companyId,
      actorUid: actor.uid,
      actorName: actor.displayName,
      actorRole: actor.role,
      action,
      targetCollection,
      targetId,
      summary,
      timestamp: new Date().toISOString(),
    };
    return [entry, ...prev.auditLogs].slice(0, 100);
  };

  const previousPayroll = dataset.payrollCycles[0];
  const currentPayroll = dataset.payrollCycles[dataset.payrollCycles.length - 1];

  const salaryProtection = useMemo(() => {
    const sumByBucket = (bucket: Receivable['bucket']) =>
      dataset.receivables
        .filter((r) => r.bucket === bucket)
        .reduce((s, r) => s + r.amount, 0);

    return calculateSalaryProtection({
      totalMonthlyPayroll: currentPayroll.totalLiability,
      availableCash: dataset.financialRecord.availableCash,
      segregatedPayrollReserve: dataset.financialRecord.segregatedPayrollReserve,
      plannedPayrollReserve: dataset.financialRecord.plannedPayrollReserve,
      essentialOperationalExpenses: dataset.financialRecord.essentialOpEx,
      otherCommittedObligations: dataset.financialRecord.otherCommitments,
      collectedReceivables: sumByBucket('collected'),
      expectedReceivables: sumByBucket('expected'),
      overdueReceivables: sumByBucket('overdue'),
      uncertainReceivables: sumByBucket('uncertain'),
      upcomingSalaryDate: currentPayroll.paydayDate,
    });
  }, [dataset.financialRecord, dataset.receivables, currentPayroll]);

  const payrollComparison = useMemo(
    () => calculatePayrollComparison(previousPayroll, currentPayroll),
    [previousPayroll, currentPayroll]
  );

  const payrollRiskHorizons = useMemo(
    () =>
      evaluatePayrollRiskHorizons({
        companyId: dataset.company.companyId,
        payrollCycle: currentPayroll,
        financialRecord: dataset.financialRecord,
        receivables: dataset.receivables,
        previousDelayCount: previousPayroll.affectedDelayedCount > 0 ? 1 : 0,
      }),
    [dataset.company.companyId, currentPayroll, previousPayroll, dataset.financialRecord, dataset.receivables]
  );

  const productionScenarios = useMemo(
    () =>
      simulateProductionScenarios({
        capacityUnits: dataset.productionRecord.capacityUnits,
        confirmedDemandUnits: dataset.productionRecord.confirmedDemandUnits,
        currentProductionUnits: dataset.productionRecord.currentProductionUnits,
        finishedGoodsInventoryUnits: dataset.productionRecord.finishedGoodsInventoryUnits,
        usableFinishedGoodsUnits: dataset.productionRecord.usableFinishedGoodsUnits,
        rawMaterialInventoryValue: dataset.productionRecord.rawMaterialInventoryValue,
        rawMaterialCostPerUnit: dataset.productionRecord.rawMaterialCostPerUnit,
        productionOverheadPerUnit: dataset.productionRecord.productionOverheadPerUnit,
        sellingPricePerUnit: dataset.productionRecord.sellingPricePerUnit,
        plannedRawMaterialPurchases: dataset.productionRecord.plannedRawMaterialPurchases,
        supplierCommitmentMinimum: dataset.productionRecord.supplierCommitmentMinimum,
        monthlyPayroll: currentPayroll.totalLiability,
        availableCash:
          dataset.financialRecord.availableCash + dataset.financialRecord.segregatedPayrollReserve,
        essentialNonProductionCommitments:
          dataset.financialRecord.essentialOpEx + dataset.financialRecord.otherCommitments,
      }),
    [dataset.productionRecord, dataset.financialRecord, currentPayroll]
  );

  const resetDemoData = () => {
    const fresh = demoRepository.resetDemoDataset();
    setDataset(fresh);
  };

  const updateFinancialRecord = (patch: Partial<FinancialRecord>, actor: AppUser) => {
    commit((prev) => {
      const updatedFin: FinancialRecord = {
        ...prev.financialRecord,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      const currPay = prev.payrollCycles[prev.payrollCycles.length - 1];
      const horizons = evaluatePayrollRiskHorizons({
        companyId: prev.company.companyId,
        payrollCycle: currPay,
        financialRecord: updatedFin,
        receivables: prev.receivables,
        previousDelayCount: 1,
      });
      return {
        ...prev,
        financialRecord: updatedFin,
        payrollAlerts: buildPayrollAlertsFromHorizons(
          prev.company.companyId,
          currPay.payrollId,
          horizons
        ),
        auditLogs: appendAudit(
          prev,
          actor,
          'FINANCIAL_RECORD_UPDATED',
          'financialRecords',
          updatedFin.recordId,
          `Updated company financial inputs (Available Cash: ₹${updatedFin.availableCash.toLocaleString('en-IN')}).`
        ),
      };
    });
  };

  const updateReceivableBucket = (
    receivableId: string,
    bucket: Receivable['bucket'],
    actor: AppUser
  ) => {
    commit((prev) => {
      const target = prev.receivables.find((r) => r.receivableId === receivableId);
      if (!target || target.bucket === bucket) return prev;

      const cashDelta =
        bucket === 'collected' && target.bucket !== 'collected'
          ? target.amount
          : target.bucket === 'collected' && bucket !== 'collected'
          ? -target.amount
          : 0;

      const nextReceivables = prev.receivables.map((r) =>
        r.receivableId === receivableId
          ? { ...r, bucket, confidencePct: bucket === 'collected' ? 100 : r.confidencePct }
          : r
      );

      const nextFinancial: FinancialRecord = {
        ...prev.financialRecord,
        availableCash: Math.max(0, prev.financialRecord.availableCash + cashDelta),
        actualCashCollected: Math.max(0, prev.financialRecord.actualCashCollected + cashDelta),
        updatedAt: new Date().toISOString(),
      };

      return {
        ...prev,
        receivables: nextReceivables,
        financialRecord: nextFinancial,
        auditLogs: appendAudit(
          prev,
          actor,
          'RECEIVABLE_STATUS_CHANGED',
          'receivables',
          receivableId,
          `Marked ${target.customerName} (${target.invoiceNumber}, ₹${target.amount.toLocaleString('en-IN')}) as ${bucket}.`
        ),
      };
    });
  };

  const updateProductionRecord = (patch: Partial<ProductionRecord>, actor: AppUser) => {
    commit((prev) => {
      const nextProd: ProductionRecord = { ...prev.productionRecord, ...patch };
      const nextDepartments = prev.departments.map((d) =>
        d.departmentId === 'dept-production'
          ? {
              ...d,
              actualProductionUnits: nextProd.currentProductionUnits,
              productionTargetUnits: nextProd.confirmedDemandUnits,
              operationalEfficiencyPct: nextProd.efficiencyPct,
            }
          : d
      );
      return {
        ...prev,
        productionRecord: nextProd,
        departments: nextDepartments,
        auditLogs: appendAudit(
          prev,
          actor,
          'PRODUCTION_PLAN_UPDATED',
          'productionRecords',
          prev.productionRecord.prodId,
          `Saved & calculated production parameters (Output: ${nextProd.currentProductionUnits.toLocaleString('en-IN')} units, Demand: ${nextProd.confirmedDemandUnits.toLocaleString('en-IN')} units, Efficiency: ${nextProd.efficiencyPct}%).`
        ),
      };
    });
  };

  const updateInventoryItem = (
    itemId: string,
    patch: Partial<InventoryItem>,
    actor: AppUser
  ) => {
    commit((prev) => {
      const nextInventory = prev.inventory.map((it) =>
        it.itemId === itemId ? { ...it, ...patch } : it
      );
      const finishedTotal = nextInventory
        .filter((i) => i.type === 'finished_goods')
        .reduce((s, i) => s + i.quantityUnits, 0);
      const usableFinished = nextInventory
        .filter((i) => i.type === 'finished_goods')
        .reduce((s, i) => s + Math.min(i.quantityUnits, i.usableForConfirmedOrdersUnits), 0);
      const rmValue = nextInventory
        .filter((i) => i.type === 'raw_material')
        .reduce((s, i) => s + i.quantityUnits * i.unitCost, 0);

      return {
        ...prev,
        inventory: nextInventory,
        productionRecord: {
          ...prev.productionRecord,
          finishedGoodsInventoryUnits: finishedTotal,
          usableFinishedGoodsUnits: usableFinished,
          rawMaterialInventoryValue: rmValue,
        },
        auditLogs: appendAudit(
          prev,
          actor,
          'INVENTORY_UPDATED',
          'inventory',
          itemId,
          `Updated inventory item ${itemId}; recalculated finished goods (${finishedTotal} units) and RM value.`
        ),
      };
    });
  };

  const deferExpense = (expenseId: string, actor: AppUser) => {
    commit((prev) => {
      const target = prev.expenses.find((e) => e.expenseId === expenseId);
      if (!target || !target.isPostponable) return prev;
      const nextStatus = target.status === 'deferred' ? 'due' : 'deferred';
      return {
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.expenseId === expenseId ? { ...e, status: nextStatus } : e
        ),
        auditLogs: appendAudit(
          prev,
          actor,
          'EXPENSE_STATUS_UPDATED',
          'expenses',
          expenseId,
          `Changed postponable expense "${target.title}" (₹${target.amount.toLocaleString('en-IN')}) to ${nextStatus}.`
        ),
      };
    });
  };

  const addRecoveryRecommendations = (recs: RecoveryRecommendation[], actor: AppUser) => {
    commit((prev) => ({
      ...prev,
      recoveryRecommendations: [...recs, ...prev.recoveryRecommendations],
      auditLogs: appendAudit(
        prev,
        actor,
        'AI_RECOVERY_PLAN_GENERATED',
        'recoveryRecommendations',
        recs[0]?.recId ?? 'batch',
        `Added ${recs.length} Gemini AI business recovery recommendation(s) pending management review.`
      ),
    }));
  };

  const decideRecommendation = (
    recId: string,
    decision: 'accepted' | 'rejected',
    actor: AppUser
  ) => {
    commit((prev) => {
      const rec = prev.recoveryRecommendations.find((r) => r.recId === recId);
      if (!rec) return prev;

      const nextRecs = prev.recoveryRecommendations.map((r) =>
        r.recId === recId ? { ...r, status: decision } : r
      );

      let nextActions = prev.recoveryActions;
      if (decision === 'accepted' && !prev.recoveryActions.some((a) => a.recommendationId === recId)) {
        const deadlineDate = new Date();
        deadlineDate.setDate(deadlineDate.getDate() + 10);
        const newAction: RecoveryAction = {
          actionId: makeId('act'),
          companyId: prev.company.companyId,
          recommendationId: recId,
          title: rec.action,
          departmentId: rec.departmentId,
          ownerName: rec.assignedPerson,
          deadline: deadlineDate.toISOString().slice(0, 10),
          progressPct: 0,
          status: 'open',
          estimatedImpactInr: rec.estimatedImpactInr,
          actualCashCollectedInr: 0,
          actualExpensesSavedInr: 0,
          notes: `Approved from ${rec.source === 'gemini_ai' ? 'Gemini AI' : 'Rule Engine'} recommendation.`,
          updatedAt: new Date().toISOString(),
        };
        nextActions = [newAction, ...prev.recoveryActions];
      }

      return {
        ...prev,
        recoveryRecommendations: nextRecs,
        recoveryActions: nextActions,
        auditLogs: appendAudit(
          prev,
          actor,
          decision === 'accepted' ? 'RECOVERY_APPROVED' : 'RECOVERY_REJECTED',
          'recoveryRecommendations',
          recId,
          `${decision === 'accepted' ? 'Accepted' : 'Rejected'} recovery recommendation: "${rec.action.slice(0, 70)}".`
        ),
      };
    });
  };

  const updateRecoveryAction = (
    actionId: string,
    patch: Partial<RecoveryAction>,
    actor: AppUser
  ) => {
    commit((prev) => ({
      ...prev,
      recoveryActions: prev.recoveryActions.map((a) =>
        a.actionId === actionId ? { ...a, ...patch, updatedAt: new Date().toISOString() } : a
      ),
      auditLogs: appendAudit(
        prev,
        actor,
        'RECOVERY_ACTION_UPDATED',
        'recoveryActions',
        actionId,
        `Updated recovery action progress (${patch.progressPct ?? ''}% / ${patch.status ?? 'updated'}).`
      ),
    }));
  };

  const publishAnnouncement = (
    input: Omit<Announcement, 'announcementId' | 'companyId' | 'acknowledgedBy' | 'createdAt'>,
    actor: AppUser
  ) => {
    commit((prev) => {
      const id = makeId('ann');
      const now = new Date().toISOString();
      const ann: Announcement = {
        ...input,
        announcementId: id,
        companyId: prev.company.companyId,
        acknowledgedBy: [],
        createdAt: now,
      };
      const newNotif = {
        notificationId: makeId('not'),
        companyId: prev.company.companyId,
        recipientUid: 'all',
        targetDepartmentId: input.scope === 'department' ? input.departmentId : undefined,
        title: `Announcement: ${input.title}`,
        message: input.body.slice(0, 120),
        type: 'announcement' as const,
        linkPath: input.scope === 'company' ? '/employee/announcements' : '/manager/announcements',
        read: false,
        createdAt: now,
      };
      return {
        ...prev,
        announcements: [ann, ...prev.announcements],
        notifications: [newNotif, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          actor,
          'ANNOUNCEMENT_PUBLISHED',
          'announcements',
          id,
          `Published ${input.scope} announcement "${input.title}".`
        ),
      };
    });
  };

  const acknowledgeAnnouncement = (announcementId: string, actor: AppUser) => {
    commit((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) =>
        a.announcementId === announcementId && !a.acknowledgedBy.includes(actor.uid)
          ? { ...a, acknowledgedBy: [...a.acknowledgedBy, actor.uid] }
          : a
      ),
    }));
  };

  const issueInstruction = (
    input: Omit<
      ManagementInstruction,
      'instructionId' | 'companyId' | 'status' | 'progressPct' | 'updates' | 'createdAt'
    >,
    actor: AppUser
  ) => {
    commit((prev) => {
      const id = makeId('inst');
      const now = new Date().toISOString();
      const inst: ManagementInstruction = {
        ...input,
        instructionId: id,
        companyId: prev.company.companyId,
        status: 'issued',
        progressPct: 0,
        updates: [],
        createdAt: now,
      };
      const notif = {
        notificationId: makeId('not'),
        companyId: prev.company.companyId,
        recipientUid: input.assignedManagerUid,
        targetRole: 'manager' as const,
        targetDepartmentId: input.departmentId,
        title: `CEO Directive: ${input.title}`,
        message: input.directive.slice(0, 120),
        type: 'instruction' as const,
        linkPath: '/manager/instructions',
        read: false,
        createdAt: now,
      };
      return {
        ...prev,
        managementInstructions: [inst, ...prev.managementInstructions],
        notifications: [notif, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          actor,
          'INSTRUCTION_ISSUED',
          'managementInstructions',
          id,
          `Issued instruction "${input.title}" to ${input.assignedManagerName}.`
        ),
      };
    });
  };

  const updateInstruction = (
    instructionId: string,
    status: ManagementInstruction['status'],
    progressPct: number,
    note: string,
    actor: AppUser
  ) => {
    commit((prev) => ({
      ...prev,
      managementInstructions: prev.managementInstructions.map((i) =>
        i.instructionId === instructionId
          ? {
              ...i,
              status,
              progressPct,
              updates: note.trim()
                ? [
                    ...i.updates,
                    {
                      authorName: actor.displayName,
                      text: note.trim(),
                      timestamp: new Date().toISOString(),
                    },
                  ]
                : i.updates,
            }
          : i
      ),
      auditLogs: appendAudit(
        prev,
        actor,
        'INSTRUCTION_UPDATED',
        'managementInstructions',
        instructionId,
        `Updated directive status to ${status} (${progressPct}%).`
      ),
    }));
  };

  const submitGrievance = (
    input: {
      employeeId: string;
      employeeName: string;
      departmentId: string;
      subject: string;
      category: Grievance['category'];
      description: string;
    },
    actor: AppUser
  ) => {
    commit((prev) => {
      const id = makeId('grv');
      const now = new Date().toISOString();
      const grv: Grievance = {
        grievanceId: id,
        companyId: prev.company.companyId,
        employeeId: input.employeeId,
        employeeName: input.employeeName,
        departmentId: input.departmentId,
        subject: input.subject,
        category: input.category,
        description: input.description,
        status: 'submitted',
        escalatedToCeo: false,
        messages: [
          {
            senderUid: actor.uid,
            senderName: actor.displayName,
            senderRole: actor.role,
            text: input.description,
            timestamp: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      };
      const dept = prev.departments.find((d) => d.departmentId === input.departmentId);
      const notif = {
        notificationId: makeId('not'),
        companyId: prev.company.companyId,
        recipientUid: dept?.managerUid ?? 'usr-mgr-hr',
        targetRole: 'manager' as const,
        targetDepartmentId: input.departmentId,
        title: `New Employee Grievance: ${input.category}`,
        message: `${input.employeeName}: ${input.subject}`,
        type: 'grievance' as const,
        linkPath: '/manager/grievances',
        read: false,
        createdAt: now,
      };
      return {
        ...prev,
        grievances: [grv, ...prev.grievances],
        notifications: [notif, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          actor,
          'GRIEVANCE_SUBMITTED',
          'grievances',
          id,
          `Employee submitted ${input.category} grievance: "${input.subject}".`
        ),
      };
    });
  };

  const respondToGrievance = (
    grievanceId: string,
    text: string,
    nextStatus: Grievance['status'],
    escalateToCeo: boolean,
    actor: AppUser
  ) => {
    commit((prev) => {
      const now = new Date().toISOString();
      const targetGrv = prev.grievances.find((g) => g.grievanceId === grievanceId);
      const targetEmp = targetGrv
        ? prev.employees.find((e) => e.employeeId === targetGrv.employeeId)
        : undefined;

      const addedNotifications = [];
      if (targetGrv) {
        addedNotifications.push({
          notificationId: makeId('not'),
          companyId: prev.company.companyId,
          recipientUid: targetEmp?.userUid ?? targetGrv.employeeId,
          targetRole: 'employee' as const,
          targetDepartmentId: targetGrv.departmentId,
          title: `Grievance Update (${nextStatus.replace('_', ' ')}): ${targetGrv.subject}`,
          message: `${actor.displayName} (${actor.title}): ${text.trim() || 'Updated grievance status.'}`,
          type: 'grievance' as const,
          linkPath: '/employee/grievances',
          read: false,
          createdAt: now,
        });

        if (escalateToCeo) {
          addedNotifications.push({
            notificationId: makeId('not'),
            companyId: prev.company.companyId,
            recipientUid: 'usr-ceo-01',
            targetRole: 'ceo' as const,
            targetDepartmentId: targetGrv.departmentId,
            title: `Escalated Employee Grievance: ${targetGrv.subject}`,
            message: `${actor.displayName} escalated ${targetGrv.employeeName}'s grievance for CEO action.`,
            type: 'grievance' as const,
            linkPath: '/ceo/grievances',
            read: false,
            createdAt: now,
          });
        }
      }

      return {
        ...prev,
        grievances: prev.grievances.map((g) =>
          g.grievanceId === grievanceId
            ? {
                ...g,
                status: nextStatus,
                escalatedToCeo: g.escalatedToCeo || escalateToCeo,
                updatedAt: now,
                messages: text.trim()
                  ? [
                      ...g.messages,
                      {
                        senderUid: actor.uid,
                        senderName: actor.displayName,
                        senderRole: actor.role,
                        text: text.trim(),
                        timestamp: now,
                      },
                    ]
                  : g.messages,
              }
            : g
        ),
        notifications: [...addedNotifications, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          actor,
          escalateToCeo ? 'GRIEVANCE_ESCALATED' : 'GRIEVANCE_UPDATED',
          'grievances',
          grievanceId,
          `Updated grievance ${grievanceId} to ${nextStatus}${escalateToCeo ? ' (Escalated to CEO)' : ''}.`
        ),
      };
    });
  };

  const submitWorkforceProposal = (
    input: Omit<WorkforceProposal, 'proposalId' | 'companyId' | 'status' | 'createdAt'>,
    actor: AppUser
  ) => {
    commit((prev) => {
      const id = makeId('prop');
      const now = new Date().toISOString();
      const ceoNotif = {
        notificationId: makeId('not'),
        companyId: prev.company.companyId,
        recipientUid: 'usr-ceo-01',
        targetRole: 'ceo' as const,
        targetDepartmentId: input.departmentId,
        title: `New Management Proposal: ${input.title}`,
        message: `${actor.displayName} submitted a ${input.type.replace('_', ' ')} proposal (${input.summary.slice(0, 100)}).`,
        type: 'instruction' as const,
        linkPath: input.targetEmployeeId ? '/ceo/employee-salaries' : '/ceo/workforce',
        read: false,
        createdAt: now,
      };
      return {
        ...prev,
        workforceProposals: [
          {
            ...input,
            proposalId: id,
            companyId: prev.company.companyId,
            status: 'pending',
            createdAt: now,
          },
          ...prev.workforceProposals,
        ],
        notifications: [ceoNotif, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          actor,
          'PROPOSAL_SUBMITTED',
          'workforceProposals',
          id,
          `Submitted ${input.type} proposal: "${input.title}".`
        ),
      };
    });
  };

  const reviewWorkforceProposal = (
    proposalId: string,
    status: 'approved' | 'rejected',
    ceoNote: string,
    actor: AppUser
  ) => {
    commit((prev) => {
      const targetProp = prev.workforceProposals.find((p) => p.proposalId === proposalId);
      const dept = targetProp
        ? prev.departments.find((d) => d.departmentId === targetProp.departmentId)
        : undefined;
      const now = new Date().toISOString();
      const mgrNotif = targetProp
        ? [
            {
              notificationId: makeId('not'),
              companyId: prev.company.companyId,
              recipientUid: dept?.managerUid ?? 'usr-mgr-prod',
              targetRole: 'manager' as const,
              targetDepartmentId: targetProp.departmentId,
              title: `CEO ${status === 'approved' ? 'Approved' : 'Rejected'} Proposal: ${targetProp.title}`,
              message: ceoNote || `Marked as ${status} by ${actor.displayName}.`,
              type: 'instruction' as const,
              linkPath: '/manager/reports',
              read: false,
              createdAt: now,
            },
          ]
        : [];
      return {
        ...prev,
        workforceProposals: prev.workforceProposals.map((p) =>
          p.proposalId === proposalId ? { ...p, status, ceoNote } : p
        ),
        notifications: [...mgrNotif, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          actor,
          status === 'approved' ? 'PROPOSAL_APPROVED' : 'PROPOSAL_REJECTED',
          'workforceProposals',
          proposalId,
          `${status === 'approved' ? 'Approved' : 'Rejected'} workforce proposal ${proposalId}.`
        ),
      };
    });
  };

  const approveEmployeeSalaryChange = (params: {
    employeeId: string;
    newSalary: number;
    changeType: 'increment' | 'reduction' | 'adjustment';
    reason: string;
    employeeMessage?: string;
    legalReviewNote?: string;
    proposalId?: string;
    actor: AppUser;
  }) => {
    commit((prev) => {
      const emp = prev.employees.find((e) => e.employeeId === params.employeeId);
      if (!emp) return prev;
      const dept = prev.departments.find((d) => d.departmentId === emp.departmentId);
      const delta = params.newSalary - emp.monthlySalary;
      const now = new Date().toISOString();
      const officialMessage = (params.employeeMessage?.trim() || params.reason.trim());

      const nextEmployees = prev.employees.map((e) =>
        e.employeeId === params.employeeId ? { ...e, monthlySalary: params.newSalary } : e
      );

      const historyId = makeId('sh');
      const nextHistory = [
        {
          historyId,
          companyId: prev.company.companyId,
          employeeId: emp.employeeId,
          previousSalary: emp.monthlySalary,
          newSalary: params.newSalary,
          changeType: params.changeType,
          effectiveDate: now.slice(0, 10),
          reason: params.reason.trim(),
          employeeMessage: officialMessage,
          acknowledgedByManager: false,
          approvedBy: `${params.actor.displayName} (${params.actor.title})`,
          legalReviewNote: params.legalReviewNote,
          createdAt: now,
        },
        ...prev.salaryHistory,
      ];

      const nextDepartments = prev.departments.map((d) =>
        d.departmentId === emp.departmentId
          ? {
              ...d,
              monthlyPayrollLiability: Math.max(0, d.monthlyPayrollLiability + delta),
              monthlyPayrollPending: Math.max(0, d.monthlyPayrollPending + delta),
            }
          : d
      );

      const currPayrollId = prev.payrollCycles[prev.payrollCycles.length - 1].payrollId;
      const nextPayrollCycles = prev.payrollCycles.map((pc, idx) =>
        idx === prev.payrollCycles.length - 1
          ? {
              ...pc,
              totalLiability: Math.max(0, pc.totalLiability + delta),
              totalPending: Math.max(0, pc.totalPending + delta),
              individualIncrementsImpact:
                delta > 0 ? pc.individualIncrementsImpact + delta : pc.individualIncrementsImpact,
              individualReductionsImpact:
                delta < 0 ? pc.individualReductionsImpact + delta : pc.individualReductionsImpact,
              individualReductionsCount:
                delta < 0 ? pc.individualReductionsCount + 1 : pc.individualReductionsCount,
            }
          : pc
      );

      const nextPayments = prev.salaryPayments.map((sp) => {
        if (sp.employeeId !== emp.employeeId || sp.payrollId !== currPayrollId) {
          return sp;
        }
        const nextPending = Math.max(0, params.newSalary - sp.amountPaid);
        const nextStatus =
          nextPending === 0
            ? ('Paid' as const)
            : sp.amountPaid > 0
            ? ('Partially Paid' as const)
            : sp.status;
        return {
          ...sp,
          grossSalary: params.newSalary,
          amountPending: nextPending,
          status: nextStatus,
          remarks: `Authorized ${params.changeType} (${params.actor.displayName}): ${officialMessage}`,
        };
      });

      // Notify Employee directly on Employee Salary Portal Dashboard & Notifications
      const employeeNotification = {
        notificationId: makeId('not'),
        companyId: prev.company.companyId,
        recipientUid: emp.userUid ?? emp.employeeId,
        targetRole: 'employee' as const,
        targetDepartmentId: emp.departmentId,
        title: `Authorized Salary ${params.changeType.charAt(0).toUpperCase() + params.changeType.slice(1)}: ₹${emp.monthlySalary.toLocaleString('en-IN')} → ₹${params.newSalary.toLocaleString('en-IN')}`,
        message: `Message from ${params.actor.displayName}: ${officialMessage}`,
        type: 'salary' as const,
        linkPath: '/employee',
        read: false,
        createdAt: now,
      };

      // Notify Department Manager in Management Department Portal
      const managerNotification = {
        notificationId: makeId('not'),
        companyId: prev.company.companyId,
        recipientUid: dept?.managerUid ?? 'usr-mgr-prod',
        targetRole: 'manager' as const,
        targetDepartmentId: emp.departmentId,
        title: `Admin Approved Salary Revision: ${emp.name} (${emp.empCode})`,
        message: `₹${emp.monthlySalary.toLocaleString('en-IN')} → ₹${params.newSalary.toLocaleString('en-IN')} · Message sent to employee: "${officialMessage}"`,
        type: 'salary' as const,
        linkPath: '/manager/payroll',
        read: false,
        createdAt: now,
      };

      const nextProposals = params.proposalId
        ? prev.workforceProposals.map((p) =>
            p.proposalId === params.proposalId
              ? {
                  ...p,
                  status: 'approved' as const,
                  ceoNote: `Approved salary revision (₹${emp.monthlySalary.toLocaleString('en-IN')} → ₹${params.newSalary.toLocaleString('en-IN')}). Message sent to employee.`,
                }
              : p
          )
        : prev.workforceProposals;

      return {
        ...prev,
        employees: nextEmployees,
        salaryHistory: nextHistory,
        departments: nextDepartments,
        payrollCycles: nextPayrollCycles,
        salaryPayments: nextPayments,
        workforceProposals: nextProposals,
        notifications: [employeeNotification, managerNotification, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          params.actor,
          'SALARY_CHANGE_APPROVED',
          'salaryHistory',
          emp.employeeId,
          `Approved ${params.changeType} for ${emp.name} (${emp.empCode}): ₹${emp.monthlySalary.toLocaleString('en-IN')} → ₹${params.newSalary.toLocaleString('en-IN')}. Message to employee: ${officialMessage}`
        ),
      };
    });
  };

  const addManagerSalaryNote = (params: {
    historyId: string;
    managerNote: string;
    actor: AppUser;
  }) => {
    commit((prev) => {
      const record = prev.salaryHistory.find((h) => h.historyId === params.historyId);
      if (!record) return prev;
      const emp = prev.employees.find((e) => e.employeeId === record.employeeId);
      const now = new Date().toISOString();
      const noteText = params.managerNote.trim() || 'Acknowledged by Department Manager.';

      const nextHistory = prev.salaryHistory.map((h) =>
        h.historyId === params.historyId
          ? {
              ...h,
              managerNote: `${params.actor.displayName} (${params.actor.title}): ${noteText}`,
              acknowledgedByManager: true,
            }
          : h
      );

      const empNotif = emp
        ? [
            {
              notificationId: makeId('not'),
              companyId: prev.company.companyId,
              recipientUid: emp.userUid ?? emp.employeeId,
              targetRole: 'employee' as const,
              targetDepartmentId: emp.departmentId,
              title: `Department Manager Note on Salary Revision`,
              message: `${params.actor.displayName}: ${noteText}`,
              type: 'salary' as const,
              linkPath: '/employee',
              read: false,
              createdAt: now,
            },
          ]
        : [];

      return {
        ...prev,
        salaryHistory: nextHistory,
        notifications: [...empNotif, ...prev.notifications],
        auditLogs: appendAudit(
          prev,
          params.actor,
          'MANAGER_SALARY_NOTE_ADDED',
          'salaryHistory',
          params.historyId,
          `Department Manager acknowledged salary revision for ${emp?.name ?? record.employeeId} and sent note: "${noteText}"`
        ),
      };
    });
  };

  const saveForecastScenario = (scenario: ForecastScenarioAssumptions, actor: AppUser) => {
    commit((prev) => {
      const exists = prev.forecastScenarios.some((s) => s.scenarioId === scenario.scenarioId);
      const nextScenarios = exists
        ? prev.forecastScenarios.map((s) => (s.scenarioId === scenario.scenarioId ? scenario : s))
        : [scenario, ...prev.forecastScenarios];
      return {
        ...prev,
        forecastScenarios: nextScenarios,
        auditLogs: appendAudit(
          prev,
          actor,
          'FORECAST_SCENARIO_SAVED',
          'forecastScenarios',
          scenario.scenarioId,
          `Saved 6-month forecast simulation "${scenario.name}" (simulation only — live records unchanged).`
        ),
      };
    });
  };

  const deleteForecastScenario = (scenarioId: string) => {
    commit((prev) => ({
      ...prev,
      forecastScenarios: prev.forecastScenarios.filter((s) => s.scenarioId !== scenarioId),
    }));
  };

  const recordAuditLog = (entry: Omit<AuditLog, 'logId' | 'companyId' | 'timestamp'>) => {
    commit((prev) => ({
      ...prev,
      auditLogs: [
        {
          ...entry,
          logId: makeId('aud'),
          companyId: prev.company.companyId,
          timestamp: new Date().toISOString(),
        },
        ...prev.auditLogs,
      ].slice(0, 100),
    }));
  };

  const markNotificationRead = (notificationId: string) => {
    commit((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.notificationId === notificationId ? { ...n, read: true } : n
      ),
    }));
  };

  return (
    <CompanyDataContext.Provider
      value={{
        dataset,
        storageMode: demoRepository.mode,
        currentPayroll,
        previousPayroll,
        salaryProtection,
        payrollComparison,
        payrollRiskHorizons,
        productionScenarios,
        resetDemoData,
        updateFinancialRecord,
        updateReceivableBucket,
        updateProductionRecord,
        updateInventoryItem,
        deferExpense,
        addRecoveryRecommendations,
        decideRecommendation,
        updateRecoveryAction,
        publishAnnouncement,
        acknowledgeAnnouncement,
        issueInstruction,
        updateInstruction,
        submitGrievance,
        respondToGrievance,
        submitWorkforceProposal,
        reviewWorkforceProposal,
        approveEmployeeSalaryChange,
        addManagerSalaryNote,
        saveForecastScenario,
        deleteForecastScenario,
        recordAuditLog,
        markNotificationRead,
      }}
    >
      {children}
    </CompanyDataContext.Provider>
  );
}

export function useCompanyData(): CompanyDataContextValue {
  const ctx = useContext(CompanyDataContext);
  if (!ctx) {
    throw new Error('useCompanyData must be used within CompanyDataProvider');
  }
  return ctx;
}
