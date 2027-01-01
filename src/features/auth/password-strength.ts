export interface PasswordStrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Empty" | "Weak" | "Fair" | "Good" | "Strong";
  checks: {
    minLength: boolean;
    hasLetter: boolean;
    hasNumber: boolean;
    hasBonus: boolean;
  };
}

export function getPasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return {
      score: 0,
      label: "Empty",
      checks: { minLength: false, hasLetter: false, hasNumber: false, hasBonus: false },
    };
  }

  const checks = {
    minLength: password.length >= 8,
    hasLetter: /[A-Za-z]/.test(password),
    hasNumber: /[0-9]/.test(password),
    hasBonus: password.length >= 12 || /[^A-Za-z0-9]/.test(password),
  };

  const score = [checks.minLength, checks.hasLetter, checks.hasNumber, checks.hasBonus].filter(
    Boolean,
  ).length as 0 | 1 | 2 | 3 | 4;

  const labels: Record<0 | 1 | 2 | 3 | 4, PasswordStrengthResult["label"]> = {
    0: "Weak",
    1: "Weak",
    2: "Fair",
    3: "Good",
    4: "Strong",
  };

  return { score, label: labels[score], checks };
}
