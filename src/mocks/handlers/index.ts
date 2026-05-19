import { adminHandlers } from "./admin.handlers";
import { agentsHandlers } from "./agents.handlers";
import { authHandlers } from "./auth.handlers";
import { customersHandlers } from "./customers.handlers";
import { forexHandlers } from "./forex.handlers";
import { kycHandlers } from "./kyc.handlers";
import { transactionsHandlers } from "./transactions.handlers";

export const handlers = [
  ...authHandlers,
  ...agentsHandlers,
  ...customersHandlers,
  ...transactionsHandlers,
  ...kycHandlers,
  ...adminHandlers,
  ...forexHandlers,
];
