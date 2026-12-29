export interface PasswordRuleResult {
  id: string;
  label: string;
  passed: boolean;
}

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(normalizeEmail(email));
}

export function evaluatePasswordRules(password: string): PasswordRuleResult[] {
  return [
    {
      id: 'length',
      label: 'Pelo menos 8 caracteres',
      passed: password.length >= 8,
    },
    {
      id: 'uppercase',
      label: 'Pelo menos 1 letra maiúscula (A–Z)',
      passed: /[A-Z]/.test(password),
    },
    {
      id: 'lowercase',
      label: 'Pelo menos 1 letra minúscula (a–z)',
      passed: /[a-z]/.test(password),
    },
    {
      id: 'number',
      label: 'Pelo menos 1 número (0–9)',
      passed: /\d/.test(password),
    },
    {
      id: 'symbol',
      label: 'Pelo menos 1 símbolo (ex: !@#$%*)',
      passed: /[^A-Za-z0-9]/.test(password),
    },
  ];
}

export function validatePassword(password: string): {
  valid: boolean;
  firstError: string | null;
  rules: PasswordRuleResult[];
} {
  const rules = evaluatePasswordRules(password);
  const failed = rules.find((r) => !r.passed);
  return {
    valid: !failed,
    firstError: failed
      ? `A palavra-passe deve ter: ${failed.label.toLowerCase()}.`
      : null,
    rules,
  };
}
