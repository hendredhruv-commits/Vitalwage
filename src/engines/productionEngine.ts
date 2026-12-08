import type { RiskLevel } from '../types/domain';
import type { ProductionScenarioInput, ProductionScenarioOutcome } from '../types/engines';
import { clampNonNegative } from '../utils/formatters';

function classifyCoverage(coveragePct: number): RiskLevel {
  if (coveragePct >= 100) return 'GREEN';
  if (coveragePct >= 75) return 'AMBER';
  return 'RED';
}

export function simulateProductionScenarios(
  input: ProductionScenarioInput
): ProductionScenarioOutcome[] {
  const capacity = clampNonNegative(input.capacityUnits);
  const demand = clampNonNegative(input.confirmedDemandUnits);
  const currentProd = Math.min(capacity, clampNonNegative(input.currentProductionUnits));
  const finishedInv = clampNonNegative(input.finishedGoodsInventoryUnits);
  const usableInv = Math.min(finishedInv, clampNonNegative(input.usableFinishedGoodsUnits));
  const rmInvValue = clampNonNegative(input.rawMaterialInventoryValue);
  const rmPerUnit = clampNonNegative(input.rawMaterialCostPerUnit);
  const overheadPerUnit = clampNonNegative(input.productionOverheadPerUnit);
  const sellingPrice = clampNonNegative(input.sellingPricePerUnit);
  const plannedRmPurchase = clampNonNegative(input.plannedRawMaterialPurchases);
  const supplierMin = clampNonNegative(input.supplierCommitmentMinimum);
  const payroll = clampNonNegative(input.monthlyPayroll);
  const availableCash = clampNonNegative(input.availableCash);
  const nonProdCommitments = clampNonNegative(input.essentialNonProductionCommitments);

  const buildScenario = (params: {
    id: ProductionScenarioOutcome['id'];
    name: string;
    description: string;
    plannedProductionUnits: number;
    inventoryUtilizedUnits: number;
    usePlannedPurchaseDirectly?: boolean;
    overheadMultiplier?: number;
    extraWarnings?: string[];
  }): ProductionScenarioOutcome => {
    const units = Math.min(capacity, clampNonNegative(params.plannedProductionUnits));
    const invUsed = Math.min(usableInv, clampNonNegative(params.inventoryUtilizedUnits));
    const requiredRm = units * rmPerUnit;

    const rawNeededPurchase = params.usePlannedPurchaseDirectly
      ? plannedRmPurchase
      : Math.max(0, requiredRm - rmInvValue);

    const additionalPurchases = Math.max(rawNeededPurchase, supplierMin);
    const deferredPurchaseAmount = Math.max(0, plannedRmPurchase - additionalPurchases);

    const overheadCost = units * overheadPerUnit * (params.overheadMultiplier ?? 1);
    const expectedProductionCosts = requiredRm + overheadCost;
    const deliverableUnits = Math.min(demand, units + invUsed);
    const expectedRevenue = deliverableUnits * sellingPrice;

    // Cash outflow this month = additional RM purchase cash + overhead + non-prod commitments
    const totalCashRequiredBeforePayroll = additionalPurchases + overheadCost + nonProdCommitments;
    const projectedCashLeftForPayroll = availableCash - totalCashRequiredBeforePayroll;
    const effectiveForPayroll = Math.max(0, projectedCashLeftForPayroll);
    const payrollCoveragePct =
      payroll === 0 ? 100 : Math.round((effectiveForPayroll / payroll) * 1000) / 10;

    const warnings: string[] = [...(params.extraWarnings ?? [])];

    if (finishedInv > usableInv && invUsed > 0) {
      warnings.push(
        `Only ${usableInv.toLocaleString('en-IN')} of ${finishedInv.toLocaleString('en-IN')} finished goods units match confirmed order specs; remaining stock is excluded from fulfillment.`
      );
    }
    if (units + invUsed < demand) {
      warnings.push(
        `Output plus usable inventory (${(units + invUsed).toLocaleString('en-IN')} units) falls short of confirmed demand (${demand.toLocaleString('en-IN')} units) — delivery deadline risk.`
      );
    }
    if (supplierMin > rawNeededPurchase && !params.usePlannedPurchaseDirectly) {
      warnings.push(
        `Minimum supplier contract commitment (₹${Math.round(supplierMin).toLocaleString('en-IN')}) prevents reducing raw material outlay further this cycle.`
      );
    }
    if (deferredPurchaseAmount > 0) {
      warnings.push(
        `₹${Math.round(deferredPurchaseAmount).toLocaleString('en-IN')} represents deferred raw material purchasing to preserve immediate payroll liquidity—not permanent cost savings.`
      );
    }

    return {
      id: params.id,
      name: params.name,
      description: params.description,
      plannedProductionUnits: units,
      inventoryUtilizedUnits: invUsed,
      requiredRawMaterialsValue: requiredRm,
      additionalRawMaterialPurchases: additionalPurchases,
      deferredPurchaseAmount,
      expectedProductionCosts,
      expectedRevenue,
      totalCashRequiredBeforePayroll,
      projectedCashLeftForPayroll,
      payrollCoveragePct,
      payrollFundingImpactVsCurrent: 0,
      feasibilityWarnings: warnings,
      riskLevel: classifyCoverage(payrollCoveragePct),
    };
  };

  // 1. Current Production Plan
  const currentScenario = buildScenario({
    id: 'current',
    name: 'Current Production Plan',
    description:
      'Maintains scheduled shop-floor output and planned raw material procurement without adjusting for excess finished stock.',
    plannedProductionUnits: currentProd,
    inventoryUtilizedUnits: 0,
    usePlannedPurchaseDirectly: true,
    extraWarnings:
      currentProd > demand
        ? [
            `Producing ${(currentProd - demand).toLocaleString('en-IN')} units above confirmed demand locks working capital in unsold inventory.`,
          ]
        : [],
  });

  // 2. Demand-Based Production
  const demandBased = buildScenario({
    id: 'demand_based',
    name: 'Demand-Based Production',
    description:
      'Aligns monthly manufacturing strictly to confirmed customer orders to eliminate overproduction cash drain.',
    plannedProductionUnits: Math.min(capacity, demand),
    inventoryUtilizedUnits: 0,
  });

  // 3. Inventory Utilization Plan
  const usableForDemand = Math.min(usableInv, demand);
  const netBuildAfterInv = Math.max(0, demand - usableForDemand);
  const inventoryPlan = buildScenario({
    id: 'inventory_utilization',
    name: 'Inventory Utilization Plan',
    description:
      'Fulfills confirmed orders first from spec-compatible finished goods inventory, manufacturing only the net balance.',
    plannedProductionUnits: Math.min(capacity, netBuildAfterInv),
    inventoryUtilizedUnits: usableForDemand,
  });

  // 4. Cost-Control Production Plan
  const costControlUnits = Math.min(capacity, Math.max(0, Math.round(netBuildAfterInv * 0.9)));
  const costControl = buildScenario({
    id: 'cost_control',
    name: 'Cost-Control Production Plan',
    description:
      'Prioritizes immediate payroll liquidity by using compatible stock, trimming avoidable overtime overhead (12%), and staggering non-urgent builds.',
    plannedProductionUnits: costControlUnits,
    inventoryUtilizedUnits: usableForDemand,
    overheadMultiplier: 0.88,
  });

  const all = [currentScenario, demandBased, inventoryPlan, costControl];
  for (const s of all) {
    s.payrollFundingImpactVsCurrent =
      s.projectedCashLeftForPayroll - currentScenario.projectedCashLeftForPayroll;
  }

  return all;
}
