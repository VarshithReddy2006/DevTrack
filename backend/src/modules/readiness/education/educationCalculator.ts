type Fraction = { numerator: bigint; denominator: bigint };

function reduced(numerator: bigint, denominator: bigint): Fraction {
  if (denominator === 0n) throw new RangeError('Division by zero is undefined.');
  if (denominator < 0n) return reduced(-numerator, -denominator);
  let left = numerator < 0n ? -numerator : numerator;
  let right = denominator;
  while (right !== 0n) [left, right] = [right, left % right];
  return { numerator: numerator / left, denominator: denominator / left };
}

function format(value: Fraction): string {
  return value.denominator === 1n ? String(value.numerator) : `${value.numerator}/${value.denominator}`;
}

/** Parses a small arithmetic grammar. User input is never executed as code. */
export function calculateArithmetic(question: string): string | undefined {
  const expression = question.trim().replace(/^(?:calculate|evaluate|compute|what is)\s+/i, '')
    .replace(/[?!=]\s*$|\.\s*$/, '').trim()
    .replace(/\u2212/g, '-').replace(/\u00d7/g, '*').replace(/\u00f7/g, '/');
  if (expression.length > 120 || !/^[0-9\s()+*/.\-]+$/.test(expression) || !/[+*/()\-]/.test(expression)) {
    return undefined;
  }

  const tokens = expression.match(/\d+(?:\.\d+)?|[^\s]/g) ?? [];
  if (tokens.length > 40) return undefined;
  let position = 0;
  const steps: string[] = [];

  function atom(): Fraction {
    const token = tokens[position++];
    if (token === '+' || token === '-') {
      const value = atom();
      return token === '+' ? value : { ...value, numerator: -value.numerator };
    }
    if (token === '(') {
      const value = operation(0);
      if (tokens[position++] !== ')') throw new SyntaxError();
      return value;
    }
    if (!token || !/^\d{1,12}(?:\.\d{1,8})?$/.test(token)) throw new SyntaxError();
    const [whole, decimal = ''] = token.split('.');
    return reduced(BigInt(whole + decimal), 10n ** BigInt(decimal.length));
  }

  function operation(minimum: number): Fraction {
    let left = atom();
    while (position < tokens.length) {
      const operator = tokens[position];
      const priority = operator === '*' || operator === '/' ? 2 : operator === '+' || operator === '-' ? 1 : 0;
      if (priority <= minimum) break;
      position++;
      const right = operation(priority);
      const { numerator: a, denominator: b } = left;
      const { numerator: c, denominator: d } = right;
      const result = operator === '*' ? reduced(a * c, b * d)
        : operator === '/' ? reduced(a * d, b * c)
          : reduced(operator === '+' ? a * d + c * b : a * d - c * b, b * d);
      steps.push(`${format(left)} ${operator} ${format(right)} = ${format(result)}`);
      left = result;
    }
    return left;
  }

  try {
    const value = operation(0);
    if (position !== tokens.length) return undefined;
    return [`Exact result: ${format(value)}`, ...steps].join('\n');
  } catch (error) {
    return error instanceof RangeError ? error.message : undefined;
  }
}
