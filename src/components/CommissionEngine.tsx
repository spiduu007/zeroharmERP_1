
interface CommissionRule {
  roleType: "BDM" | "Coach";
  label: string;
  startAmount: number;
  endAmount: number;
  commissionPercent: number;
  leadershipBonusPercent: number;
  performanceBonusEnabled: boolean;
}

interface Transaction {
  amount: number;
  customerId: string;
  coachId: string;
  bdmId: string;
  date: Date;
}

export class CommissionEngine {
  private rules: CommissionRule[] = [];
  
  constructor(rules: CommissionRule[]) {
    this.rules = rules;
  }

  calculateCommission(transaction: Transaction, userType: "BDM" | "Coach", userId: string): number {
    const applicableRules = this.rules.filter(rule => 
      rule.roleType === userType && 
      transaction.amount >= rule.startAmount && 
      transaction.amount <= rule.endAmount
    );

    if (applicableRules.length === 0) return 0;

    const rule = applicableRules[0]; // Take the first matching rule
    const commission = (transaction.amount * rule.commissionPercent) / 100;
    return Math.round(commission * 100) / 100; // Round to 2 decimal places
  }

  calculateLeadershipBonus(transactions: Transaction[], bdmId: string): number {
    // Calculate 3-level leadership bonus
    const bdmRule = this.rules.find(rule => rule.roleType === "BDM");
    if (!bdmRule || bdmRule.leadershipBonusPercent === 0) return 0;

    const totalVolume = transactions
      .filter(t => t.bdmId === bdmId)
      .reduce((sum, t) => sum + t.amount, 0);

    const bonus = (totalVolume * bdmRule.leadershipBonusPercent) / 100;
    return Math.round(bonus * 100) / 100; // Round to 2 decimal places
  }

  calculateBDMPerformanceBonus(
    monthlyTurnover: number, 
    bdmPoints: { bdmId: string; points: number }[]
  ): { bdmId: string; bonus: number }[] {
    // Equation 1.4: 5% of monthly turnover
    const totalBonusPool = monthlyTurnover * 0.05;
    const totalPoints = bdmPoints.reduce((sum, bdm) => sum + bdm.points, 0);

    if (totalPoints === 0) return [];

    return bdmPoints.map(bdm => ({
      bdmId: bdm.bdmId,
      bonus: Math.round(((bdm.points / totalPoints) * totalBonusPool) * 100) / 100 // Round to 2 decimal places
    }));
  }

  calculateCoachPerformanceBonus(
    monthlyTurnover: number,
    coachesByRole: { roleId: string; coaches: string[] }[]
  ): { coachId: string; bonus: number }[] {
    // Equation 1.5: 1% of monthly turnover
    const totalBonusPool = monthlyTurnover * 0.01;
    const results: { coachId: string; bonus: number }[] = [];

    coachesByRole.forEach(roleGroup => {
      const bonusPerCoach = Math.round((totalBonusPool / roleGroup.coaches.length) * 100) / 100; // Round to 2 decimal places
      roleGroup.coaches.forEach(coachId => {
        results.push({ coachId, bonus: bonusPerCoach });
      });
    });

    return results;
  }

  generateCommissionReport(
    transactions: Transaction[],
    startDate: Date,
    endDate: Date
  ) {
    const filteredTransactions = transactions.filter(
      t => t.date >= startDate && t.date <= endDate
    );

    const report = {
      totalTransactions: filteredTransactions.length,
      totalVolume: filteredTransactions.reduce((sum, t) => sum + t.amount, 0),
      bdmCommissions: new Map<string, number>(),
      coachCommissions: new Map<string, number>(),
      leadershipBonuses: new Map<string, number>()
    };

    filteredTransactions.forEach(transaction => {
      // Calculate BDM commission
      const bdmCommission = this.calculateCommission(transaction, "BDM", transaction.bdmId);
      report.bdmCommissions.set(
        transaction.bdmId,
        (report.bdmCommissions.get(transaction.bdmId) || 0) + bdmCommission
      );

      // Calculate Coach commission
      const coachCommission = this.calculateCommission(transaction, "Coach", transaction.coachId);
      report.coachCommissions.set(
        transaction.coachId,
        (report.coachCommissions.get(transaction.coachId) || 0) + coachCommission
      );

      // Calculate Leadership bonus
      const leadershipBonus = this.calculateLeadershipBonus([transaction], transaction.bdmId);
      report.leadershipBonuses.set(
        transaction.bdmId,
        (report.leadershipBonuses.get(transaction.bdmId) || 0) + leadershipBonus
      );
    });

    return report;
  }
}
