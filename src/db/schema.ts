// Schéma métier AniBudget Web, aligné sur les migrations et règles du projet mobile.
import {
  pgTable,
  pgEnum,
  bigint,
  smallint,
  numeric,
  text,
  varchar,
  boolean,
  date,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

export const budgetStatus = pgEnum("budget_status", ["draft", "active", "closed"]);
export const recommendationType = pgEnum("recommendation_type", ["alerte", "conseil", "encouragement"]);
export const settingsTheme = pgEnum("settings_theme", ["light", "dark", "system"]);
export const periodType = pgEnum("period_type", ["weekly", "monthly", "yearly"]);

// Compteurs partagés entre instances pour les limites de sécurité.
export const securityRateLimits = pgTable("security_rate_limits", {
  key: text("key").primaryKey(),
  hits: smallint("hits").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
}, (t) => [index("security_rate_limits_expiry_idx").on(t.expiresAt)]);

export const userSettings = pgTable(
  "user_settings",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull().unique().references(() => user.id, { onDelete: "cascade" }),
    theme: settingsTheme("theme").notNull().default("system"),
    currency: varchar("currency", { length: 20 }).notNull().default("FCFA"),
    notificationsEnabled: boolean("notifications_enabled").notNull().default(true),
    hasCompletedOnboarding: boolean("has_completed_onboarding").notNull().default(false),
    ...timestamps,
  },
);

export const expenseCategories = pgTable(
  "expense_categories",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 255 }).notNull(),
    icon: varchar("icon", { length: 100 }),
    isActive: boolean("is_active").notNull().default(true),
    // Couleur facultative propre au web; les catégories mobiles ne la définissent pas.
    color: varchar("color", { length: 9 }),
    ...timestamps,
  },
  (t) => [index("expense_categories_user_idx").on(t.userId)],
);

export const budgets = pgTable(
  "budgets",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    month: smallint("month").notNull(),
    year: smallint("year").notNull(),
    monthlySalary: numeric("monthly_salary", { precision: 12, scale: 2, mode: "number" }).notNull(),
    status: budgetStatus("status").notNull().default("active"),
    aiAdvice: text("ai_advice"),
    ...timestamps,
  },
  (t) => [uniqueIndex("budgets_user_month_year_uq").on(t.userId, t.month, t.year)],
);

export const budgetItems = pgTable(
  "budget_items",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    budgetId: bigint("budget_id", { mode: "number" }).notNull().references(() => budgets.id, { onDelete: "cascade" }),
    categoryId: bigint("category_id", { mode: "number" }).notNull().references(() => expenseCategories.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2, mode: "number" }).notNull(),
    // Conservé en facultatif pour ne pas perdre les libellés déjà saisis sur le web.
    label: varchar("label", { length: 120 }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex("budget_items_budget_category_uq").on(t.budgetId, t.categoryId),
    index("budget_items_budget_idx").on(t.budgetId),
  ],
);

export const projects = pgTable(
  "projects",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    name: varchar("name", { length: 100 }).notNull(),
    targetAmount: numeric("target_amount", { precision: 15, scale: 2, mode: "number" }).notNull(),
    targetDate: date("target_date", { mode: "string" }),
    durationMonths: smallint("duration_months"),
    periodType: periodType("period_type").notNull().default("monthly"),
    totalPeriods: smallint("total_periods").notNull().default(1),
    status: varchar("status", { length: 20 }).notNull().default("active"),
    ...timestamps,
  },
  (t) => [index("projects_user_status_idx").on(t.userId, t.status)],
);

export const projectCheckins = pgTable(
  "project_checkins",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    projectId: bigint("project_id", { mode: "number" }).notNull().references(() => projects.id, { onDelete: "cascade" }),
    periodIndex: smallint("period_index").notNull(),
    periodLabel: varchar("period_label", { length: 50 }).notNull(),
    dueDate: date("due_date", { mode: "string" }),
    isDone: boolean("is_done").notNull().default(false),
    checkedAt: timestamp("checked_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [uniqueIndex("project_checkins_project_period_uq").on(t.projectId, t.periodIndex)],
);

export const appNotifications = pgTable(
  "app_notifications",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 255 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    message: text("message").notNull(),
    link: varchar("link", { length: 500 }),
    isRead: boolean("is_read").notNull().default(false),
    ...timestamps,
  },
  (t) => [
    index("app_notifications_user_idx").on(t.userId),
    index("app_notifications_user_read_created_idx").on(t.userId, t.isRead, t.createdAt),
  ],
);

export const aiRecommendations = pgTable(
  "ai_recommendations",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
    budgetId: bigint("budget_id", { mode: "number" }).references(() => budgets.id, { onDelete: "cascade" }),
    type: recommendationType("type").notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    message: text("message").notNull(),
    isRead: boolean("is_read").notNull().default(false),
    ...timestamps,
  },
  (t) => [index("ai_recommendations_user_idx").on(t.userId)],
);

export const emailOtps = pgTable(
  "email_otps",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    otp: varchar("otp", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    verified: boolean("verified").notNull().default(false),
    ...timestamps,
  },
);

// Codes à 6 chiffres pour la réinitialisation du mot de passe (hachés, usage unique).
export const passwordResetCodes = pgTable(
  "password_reset_codes",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    email: varchar("email", { length: 255 }).notNull(),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    attempts: smallint("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    ip: varchar("ip", { length: 45 }),
    ...timestamps,
  },
  (t) => [index("password_reset_codes_email_idx").on(t.email)],
);

// Token temporaire à usage unique (10 min) délivré après vérification du code.
export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    email: varchar("email", { length: 255 }).notNull(),
    tokenHash: varchar("token_hash", { length: 64 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("password_reset_tokens_email_idx").on(t.email)],
);
