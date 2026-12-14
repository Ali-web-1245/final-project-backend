import { Prisma } from "@prisma/client";

type MoneyLike = number | string | Prisma.Decimal;

export const toMoney = (value: MoneyLike) => {
  const n = typeof value === "number" ? value : Number(value.toString());
  return Math.round((n + Number.EPSILON) * 100) / 100;
};

export const decimal = (value: number | string) => new Prisma.Decimal(toMoney(value).toFixed(2));

export const addMoney = (a: MoneyLike, b: MoneyLike) =>
  toMoney(toMoney(a) + toMoney(b));

export const subMoney = (a: MoneyLike, b: MoneyLike) =>
  toMoney(toMoney(a) - toMoney(b));
