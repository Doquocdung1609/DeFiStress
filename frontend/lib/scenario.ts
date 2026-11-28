export type ScenarioForm = {
  name: string;
  shock_pct: number;
  liquidity_haircut_pct: number;
  gas_multiplier: number;
  liquidator_capital_usdc: number;
  arbitrage_capacity_pct: number;
  liquidator_capacity_usdc: number;
  liquidator_delay_steps: number;
  liquidator_min_profit_usdc: number;
  arbitrage_delay_steps: number;
  horizon_steps: number;
  timestep_seconds: number;
  monte_carlo_runs: number;
  seed: number;
  volatility_pct: number;
  liquidation_threshold_override: number;
  liquidation_bonus_override: number;
  max_waves: number;
};



export const professorPreset: ScenarioForm = {
  name: "Professor Demo",
  shock_pct: -20,
  liquidity_haircut_pct: 40,
  gas_multiplier: 2,
  liquidator_capital_usdc: 10_000_000,
  arbitrage_capacity_pct: 50,
  liquidator_capacity_usdc: 2_500_000,
  liquidator_delay_steps: 0,
  liquidator_min_profit_usdc: 0,
  arbitrage_delay_steps: 0,
  horizon_steps: 12,
  timestep_seconds: 60,
  monte_carlo_runs: 100,
  seed: 20260914,
  volatility_pct: 2,
  liquidation_threshold_override: 0.825,
  liquidation_bonus_override: 1.05,
  max_waves: 12,
};

export const scenarioPresets: Record<string, ScenarioForm> = {
  Baseline: { ...professorPreset, name: "Baseline", shock_pct: -10, liquidity_haircut_pct: 0, gas_multiplier: 1, arbitrage_capacity_pct: 100 },
  Moderate: { ...professorPreset, name: "Moderate", shock_pct: -15, liquidity_haircut_pct: 25, gas_multiplier: 1.5, arbitrage_capacity_pct: 75 },
  Severe: { ...professorPreset, name: "Severe", shock_pct: -30, liquidity_haircut_pct: 60, gas_multiplier: 4, arbitrage_capacity_pct: 25 },
  "Low Liquidity": { ...professorPreset, name: "Low Liquidity", liquidity_haircut_pct: 75 },
  "High Gas": { ...professorPreset, name: "High Gas", gas_multiplier: 8 },
  "No Arbitrage": { ...professorPreset, name: "No Arbitrage", arbitrage_capacity_pct: 0 },
  "Strong Arbitrage": { ...professorPreset, name: "Strong Arbitrage", arbitrage_capacity_pct: 100 },
  "Policy Experiment": { ...professorPreset, name: "Policy Experiment", liquidation_threshold_override: 0.8, liquidation_bonus_override: 1.04 },
};

