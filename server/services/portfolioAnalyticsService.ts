import { getPortfolioPositions, getPortfolioTrades } from "../db";

/**
 * Portfolio Analytics Service
 * Calculates performance metrics, risk metrics, and portfolio statistics
 */

export interface PortfolioMetrics {
  totalValue: number;
  totalCost: number;
  unrealizedPnL: number;
  realizedPnL: number;
  totalPnL: number;
  totalReturn: number; // percentage
  winRate: number; // percentage
  profitFactor: number;
  maxDrawdown: number; // percentage
  sharpeRatio: number;
  sortinoRatio: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  averageWin: number;
  averageLoss: number;
  riskRewardRatio: number;
}

export interface PositionMetrics {
  symbol: string;
  quantity: number;
  entryPrice: number;
  currentPrice: number;
  value: number;
  cost: number;
  unrealizedPnL: number;
  unrealizedReturn: number; // percentage
  weight: number; // percentage of portfolio
}

/**
 * Calculate portfolio metrics
 */
export async function calculatePortfolioMetrics(
  portfolioId: number,
  initialBalance: number
): Promise<PortfolioMetrics> {
  const positions = await getPortfolioPositions(portfolioId);
  const trades = await getPortfolioTrades(portfolioId, 1000);

  // Calculate position metrics
  let totalValue = 0;
  let totalCost = 0;
  let unrealizedPnL = 0;

  positions.forEach((position) => {
    if (position.status === "open") {
      const positionValue = Number(position.quantity) * Number(position.currentPrice);
      const positionCost = Number(position.quantity) * Number(position.entryPrice);
      const positionPnL = Number(position.unrealizedPnL);

      totalValue += positionValue;
      totalCost += positionCost;
      unrealizedPnL += positionPnL;
    }
  });

  // Calculate realized P&L and trade statistics
  let realizedPnL = 0;
  let winningTrades = 0;
  let losingTrades = 0;
  let totalWins = 0;
  let totalLosses = 0;

  trades.forEach((trade) => {
    if (trade.status === "closed" && trade.pnl !== null) {
      const pnl = Number(trade.pnl);
      realizedPnL += pnl;

      if (pnl > 0) {
        winningTrades++;
        totalWins += pnl;
      } else if (pnl < 0) {
        losingTrades++;
        totalLosses += Math.abs(pnl);
      }
    }
  });

  const totalTrades = trades.filter((t) => t.status === "closed").length;
  const totalPnL = unrealizedPnL + realizedPnL;
  const totalReturn = initialBalance > 0 ? (totalPnL / initialBalance) * 100 : 0;
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
  const profitFactor = totalLosses > 0 ? totalWins / totalLosses : totalWins > 0 ? 100 : 0;
  const averageWin = winningTrades > 0 ? totalWins / winningTrades : 0;
  const averageLoss = losingTrades > 0 ? totalLosses / losingTrades : 0;
  const riskRewardRatio = averageLoss > 0 ? averageWin / averageLoss : 0;

  // Calculate risk metrics (simplified)
  const maxDrawdown = calculateMaxDrawdown(trades, initialBalance);
  const sharpeRatio = calculateSharpeRatio(trades, initialBalance);
  const sortinoRatio = calculateSortinoRatio(trades, initialBalance);

  return {
    totalValue,
    totalCost,
    unrealizedPnL,
    realizedPnL,
    totalPnL,
    totalReturn,
    winRate,
    profitFactor,
    maxDrawdown,
    sharpeRatio,
    sortinoRatio,
    totalTrades,
    winningTrades,
    losingTrades,
    averageWin,
    averageLoss,
    riskRewardRatio,
  };
}

/**
 * Calculate position-level metrics
 */
export async function calculatePositionMetrics(
  portfolioId: number,
  totalPortfolioValue: number
): Promise<PositionMetrics[]> {
  const positions = await getPortfolioPositions(portfolioId);

  return positions
    .filter((p) => p.status === "open")
    .map((position) => {
      const quantity = Number(position.quantity);
      const entryPrice = Number(position.entryPrice);
      const currentPrice = Number(position.currentPrice);
      const value = quantity * currentPrice;
      const cost = quantity * entryPrice;
      const unrealizedPnL = Number(position.unrealizedPnL);
      const unrealizedReturn = cost > 0 ? (unrealizedPnL / cost) * 100 : 0;
      const weight = totalPortfolioValue > 0 ? (value / totalPortfolioValue) * 100 : 0;

      return {
        symbol: position.symbol,
        quantity,
        entryPrice,
        currentPrice,
        value,
        cost,
        unrealizedPnL,
        unrealizedReturn,
        weight,
      };
    });
}

/**
 * Calculate maximum drawdown
 */
function calculateMaxDrawdown(trades: any[], initialBalance: number): number {
  if (trades.length === 0) return 0;

  let peak = initialBalance;
  let maxDrawdown = 0;
  let runningBalance = initialBalance;

  trades
    .filter((t) => t.status === "closed")
    .sort((a, b) => new Date(a.closedAt).getTime() - new Date(b.closedAt).getTime())
    .forEach((trade) => {
      runningBalance += Number(trade.pnl || 0);
      if (runningBalance > peak) {
        peak = runningBalance;
      }
      const drawdown = ((peak - runningBalance) / peak) * 100;
      if (drawdown > maxDrawdown) {
        maxDrawdown = drawdown;
      }
    });

  return maxDrawdown;
}

/**
 * Calculate Sharpe Ratio (simplified)
 * Assumes risk-free rate of 2% annually
 */
function calculateSharpeRatio(trades: any[], initialBalance: number): number {
  if (trades.length === 0) return 0;

  const returns: number[] = [];
  let runningBalance = initialBalance;

  trades
    .filter((t) => t.status === "closed")
    .forEach((trade) => {
      const pnl = Number(trade.pnl || 0);
      runningBalance += pnl;
      const returnPercent = (pnl / runningBalance) * 100;
      returns.push(returnPercent);
    });

  if (returns.length < 2) return 0;

  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance =
    returns.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / returns.length;
  const stdDev = Math.sqrt(variance);

  if (stdDev === 0) return 0;

  const riskFreeRate = 2 / 252; // 2% annual / 252 trading days
  const sharpeRatio = (avgReturn - riskFreeRate) / stdDev;

  return sharpeRatio;
}

/**
 * Calculate Sortino Ratio (simplified)
 * Similar to Sharpe but only considers downside volatility
 */
function calculateSortinoRatio(trades: any[], initialBalance: number): number {
  if (trades.length === 0) return 0;

  const returns: number[] = [];
  let runningBalance = initialBalance;

  trades
    .filter((t) => t.status === "closed")
    .forEach((trade) => {
      const pnl = Number(trade.pnl || 0);
      runningBalance += pnl;
      const returnPercent = (pnl / runningBalance) * 100;
      returns.push(returnPercent);
    });

  if (returns.length < 2) return 0;

  const avgReturn = returns.reduce((a, b) => a + b, 0) / returns.length;

  // Only consider negative returns for downside volatility
  const downside = returns.filter((r) => r < 0);
  if (downside.length === 0) return avgReturn > 0 ? 100 : 0;

  const downsideVariance =
    downside.reduce((sum, r) => sum + Math.pow(r - avgReturn, 2), 0) / downside.length;
  const downsideStdDev = Math.sqrt(downsideVariance);

  if (downsideStdDev === 0) return 0;

  const riskFreeRate = 2 / 252;
  const sortinoRatio = (avgReturn - riskFreeRate) / downsideStdDev;

  return sortinoRatio;
}

/**
 * Calculate correlation between two assets
 */
export function calculateCorrelation(prices1: number[], prices2: number[]): number {
  if (prices1.length !== prices2.length || prices1.length < 2) return 0;

  const n = prices1.length;
  const mean1 = prices1.reduce((a, b) => a + b, 0) / n;
  const mean2 = prices2.reduce((a, b) => a + b, 0) / n;

  let covariance = 0;
  let variance1 = 0;
  let variance2 = 0;

  for (let i = 0; i < n; i++) {
    const dev1 = prices1[i] - mean1;
    const dev2 = prices2[i] - mean2;
    covariance += dev1 * dev2;
    variance1 += dev1 * dev1;
    variance2 += dev2 * dev2;
  }

  const stdDev1 = Math.sqrt(variance1 / n);
  const stdDev2 = Math.sqrt(variance2 / n);

  if (stdDev1 === 0 || stdDev2 === 0) return 0;

  return (covariance / n) / (stdDev1 * stdDev2);
}

/**
 * Calculate Value at Risk (VaR) - 95% confidence
 */
export function calculateVaR(returns: number[], confidence: number = 0.95): number {
  if (returns.length === 0) return 0;

  const sorted = [...returns].sort((a, b) => a - b);
  const index = Math.floor(sorted.length * (1 - confidence));

  return sorted[index];
}
