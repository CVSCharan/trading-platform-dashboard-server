/**
 * Admin Production Seeder — Master Vendor Bootstrap
 *
 * Seeds one master vendor with full stack:
 *   vendor → role → staff → server → margin profile → floating leverage
 *   → trading group (with all sub-configs) → vendorInstrumentMapping (from DB)
 *   → groupSymbolConfig → user → trading account → ledger accounts → snapshot
 *
 * Instruments are NOT seeded here — they come from the DB (system seed).
 * VendorInstrumentMapping is created here because this is a vendor-scoped seed,
 * not a SYSTEM-level one.
 *
 * Idempotent — safe to re-run.
 */

import "dotenv/config";
import {
  AccountMode,
  ApprovalStatus,
  AssetClass,
  Environment,
  InstrumentType,
  KYCStatus,
  OrderFillingType,
  Permission,
  PositionMode,
  ServerStatus,
  StaffType,
  SymbolExecutionMode,
  SymbolTradeMode,
  TradeCalcMode,
  TradeMode,
  TradingAccountStatus,
} from "../generated/prisma/client";
import { prisma } from "../src/config/db";

const SEEDED_TERMINAL_SERVER_KEY = "MetaQuotes-Demo";
const SEEDED_TERMINAL_LOGIN = 100001;
const SEEDED_TRADER_PASSWORD = "Test@12345";
const SEEDED_INVESTOR_PASSWORD = "Testing@12345";
const SEEDED_APP_PASSWORD = "Test@12345";
const SEEDED_DEMO_GROUP_NAME = "FOREX-HEDGED-USD";

async function upsertVendor() {
  return prisma.vendor.upsert({
    where: { code: "MONEYPLANTFX" },
    update: {
      name: "MoneyplantFX",
      legalName: "MoneyplantFX",
      settings: {
        seededBy: "prisma/seed.ts",
        userApiOnly: true,
      },
    },
    create: {
      code: "MONEYPLANTFX",
      name: "MoneyplantFX",
      legalName: "MoneyplantFX",
      settings: {
        seededBy: "prisma/seed.ts",
        userApiOnly: true,
      },
    },
  });
}

async function upsertRole() {
  const allPermissions = Object.values(Permission);

  return prisma.role.upsert({
    where: { name: "VENDOR_ADMIN" },
    update: {
      permissions: allPermissions,
      isActive: true,
    },
    create: {
      name: "VENDOR_ADMIN",
      permissions: allPermissions,
      isActive: true,
    },
  });
}

async function upsertStaff(
  vendorId: string,
  roleId: string,
  hashedPassword: string,
) {
  return prisma.staff.upsert({
    where: { email: "admin@moneyplantfx.com" },
    update: {
      vendorId,
      roleId,
      type: StaffType.ADMIN,
      isActive: true,
      wallet: {
        upsert: {
          update: { balance: 1000000 },
          create: { balance: 1000000 },
        },
      },
      platformCharges: {
        upsert: {
          update: {},
          create: {},
        },
      },
    },
    create: {
      vendorId,
      email: "admin@moneyplantfx.com",
      name: "MoneyplantFX Admin",
      dob: new Date("1985-01-01T00:00:00.000Z"),
      password: hashedPassword,
      roleId,
      phone: "+919900000001",
      type: StaffType.ADMIN,
      isActive: true,
      address: "MoneyplantFX HQ",
      wallet: {
        create: {
          balance: 1000000,
        },
      },
      platformCharges: {
        create: {},
      },
    },
  });
}

async function upsertStaffUserIdSeries(staffId: string) {
  return prisma.staffUserIdSeries.upsert({
    where: { staffId },
    update: {
      start: 100001,
      end: 199999,
      current: 100002,
    },
    create: {
      staffId,
      start: 100001,
      end: 199999,
      current: 100002,
    },
  });
}

async function upsertServer() {
  return prisma.server.upsert({
    where: { serverKey: SEEDED_TERMINAL_SERVER_KEY },
    update: {
      region: "ap-south-1",
      availabilityZone: "ap-south-1a",
      privateIp: "10.0.0.10",
      publicIp: "127.0.0.1",
      wsEndpoint: "wss://terminal-test.indianifty.com/ws",
      httpEndpoint: "https://terminal-test.indianifty.com/api",
      environment: Environment.DEV,
      version: "1.0.0",
      status: ServerStatus.ONLINE,
      startedAt: new Date(),
    },
    create: {
      serverKey: SEEDED_TERMINAL_SERVER_KEY,
      region: "ap-south-1",
      availabilityZone: "ap-south-1a",
      privateIp: "10.0.0.10",
      publicIp: "127.0.0.1",
      wsEndpoint: "wss://terminal-test.indianifty.com/ws",
      httpEndpoint: "https://terminal-test.indianifty.com/api",
      environment: Environment.DEV,
      version: "1.0.0",
      status: ServerStatus.ONLINE,
      startedAt: new Date(),
    },
  });
}

async function upsertUser(
  vendorId: string,
  staffId: string,
  hashedPassword: string,
) {
  return prisma.user.upsert({
    where: { email: "dcode.0n1@outlook.com" },
    update: {
      vendorId,
      staffId,
      uniqueId: 100001,
      password: hashedPassword,
      firstName: "Rakshak",
      lastName: "Khandelwal",
      email: "dcode.0n1@outlook.com",
      phone: "+06376877564",
      kycStatus: KYCStatus.VERIFIED,
      approvalStatus: ApprovalStatus.APPROVED,
      approvedBy: staffId,
      approvedAt: new Date(),
      isVerified: true,
      isActive: true,
    },
    create: {
      vendorId,
      staffId,
      firstName: "Rakshak",
      lastName: "Khandelwal",
      email: "dcode.0n1@outlook.com",
      phone: "+06376877564",
      password: hashedPassword,
      dob: new Date("1995-01-01T00:00:00.000Z"),
      uniqueId: 100001,
      kycStatus: KYCStatus.VERIFIED,
      approvalStatus: ApprovalStatus.APPROVED,
      approvedBy: staffId,
      approvedAt: new Date(),
      isVerified: true,
      isActive: true,
    },
  });
}

async function upsertTradingGroup(
  vendorId: string,
  staffId: string,
  serverId: string,
) {
  return prisma.tradingGroup.upsert({
    where: {
      vendorId_name: {
        vendorId,
        name: SEEDED_DEMO_GROUP_NAME,
      },
    },
    update: {
      staffId,
      defaultLeverage: 100,
      defaultCurrency: "USD",
      positionMode: PositionMode.HEDGING,
      tradeMode: TradeMode.NORMAL,
      defaultFillPolicy: OrderFillingType.RETURN,
      permissions: {
        update: {
          allowMarketOrders: true,
          allowPendingOrders: true,
          allowCloseBy: true,
          allowAlgoTrading: true,
          allowManualTrading: true,
          allowSLTPModification: true,
        },
      },
      isActive: true,
    },
    create: {
      serverId,
      vendorId,
      staffId,
      name: SEEDED_DEMO_GROUP_NAME,
      defaultLeverage: 100,
      defaultCurrency: "USD",
      positionMode: PositionMode.HEDGING,
      tradeMode: TradeMode.NORMAL,
      defaultFillPolicy: OrderFillingType.RETURN,
      permissions: {
        create: {
          allowMarketOrders: true,
          allowPendingOrders: true,
          allowCloseBy: true,
          allowAlgoTrading: true,
          allowManualTrading: true,
          allowSLTPModification: true,
        },
      },
      isActive: true,
    },
  });
}

async function upsertTradingAccount(params: {
  userId: string;
  vendorId: string;
  groupId: string;
  serverId: string;
  traderPasswordHash: string;
  investorPasswordHash: string;
}) {
  const existing = await prisma.tradingAccount.findFirst({
    where: {
      userId: params.userId,
      groupId: params.groupId,
      type: AccountMode.DEMO,
    },
  });

  if (existing) {
    return prisma.tradingAccount.update({
      where: { id: existing.id },
      data: {
        login: SEEDED_TERMINAL_LOGIN,
        vendorId: params.vendorId,
        serverId: params.serverId,
        status: TradingAccountStatus.ACTIVE,
        externalAccountId: `${SEEDED_TERMINAL_SERVER_KEY}:${SEEDED_TERMINAL_LOGIN}`,
        brokerLogin: String(SEEDED_TERMINAL_LOGIN),
        masterPasswordRef: params.traderPasswordHash,
        investorPasswordRef: params.investorPasswordHash,
        readOnlyPasswordRef: params.investorPasswordHash,
        currency: "USD",
        balance: 100000,
        credit: 0,
        equity: 100000,
        usedMargin: 0,
        freeMargin: 100000,
        marginLevel: 0,
        leverage: 100,
        positionMode: PositionMode.HEDGING,
        metricsAt: new Date(),
      },
    });
  }

  return prisma.tradingAccount.create({
    data: {
      login: SEEDED_TERMINAL_LOGIN,
      userId: params.userId,
      vendorId: params.vendorId,
      groupId: params.groupId,
      serverId: params.serverId,
      name: "Rakshak Khandelwal",
      type: AccountMode.DEMO,
      externalAccountId: `${SEEDED_TERMINAL_SERVER_KEY}:${SEEDED_TERMINAL_LOGIN}`,
      brokerLogin: String(SEEDED_TERMINAL_LOGIN),
      masterPasswordRef: params.traderPasswordHash,
      investorPasswordRef: params.investorPasswordHash,
      readOnlyPasswordRef: params.investorPasswordHash,
      currency: "USD",
      balance: 100000,
      credit: 0,
      equity: 100000,
      usedMargin: 0,
      freeMargin: 100000,
      marginLevel: 0,
      leverage: 100,
      marginCallLevel: 100,
      stopOutLevel: 50,
      positionMode: PositionMode.HEDGING,
      status: TradingAccountStatus.ACTIVE,
      isReadOnly: false,
      metricsAt: new Date(),
    },
  });
}

async function upsertLedgerAccounts(accountId: string, vendorId: string) {
  const ledgerTypes = ["USER_CASH", "USER_CREDIT", "MARGIN_BLOCKED"] as const;

  for (const type of ledgerTypes) {
    const existing = await prisma.ledgerAccount.findFirst({
      where: {
        accountId,
        type,
      },
    });

    if (!existing) {
      await prisma.ledgerAccount.create({
        data: {
          accountId,
          vendorId,
          type,
        },
      });
    }
  }
}

async function upsertInstrumentsAndPermissions(groupId: string) {
  const seedInstruments = [
    {
      symbol: "EURUSD",
      displayName: "Euro vs US Dollar",
      assetClass: AssetClass.FOREX,
      instrumentType: InstrumentType.SPOT,
      digits: 5,
      tickSize: 0.00001,
      tickValue: 1,
      lotSize: 0.01,
      contractSize: 100000,
      profitCalcMode: TradeCalcMode.FOREX,
      marginCalcMode: TradeCalcMode.FOREX,
      tradeExecutionMode: SymbolExecutionMode.MARKET,
      lastPrice: 1.08235,
      bid: 1.08234,
      ask: 1.08236,
      quoteCurrency: "USD",
      baseCurrency: "EUR",
      profitCurrency: "USD",
      marginCurrency: "USD",
    },
    {
      symbol: "XAUUSD",
      displayName: "Gold vs US Dollar",
      assetClass: AssetClass.METALS,
      instrumentType: InstrumentType.SPOT,
      digits: 2,
      tickSize: 0.01,
      tickValue: 1,
      lotSize: 0.01,
      contractSize: 100,
      profitCalcMode: TradeCalcMode.CFD,
      marginCalcMode: TradeCalcMode.CFD,
      tradeExecutionMode: SymbolExecutionMode.MARKET,
      lastPrice: 2235.5,
      bid: 2235.4,
      ask: 2235.6,
      quoteCurrency: "USD",
      baseCurrency: "XAU",
      profitCurrency: "USD",
      marginCurrency: "USD",
    },
    {
      symbol: "BTCUSD",
      displayName: "Bitcoin vs US Dollar",
      assetClass: AssetClass.CRYPTO,
      instrumentType: InstrumentType.CFD,
      digits: 2,
      tickSize: 0.01,
      tickValue: 1,
      lotSize: 0.01,
      contractSize: 1,
      profitCalcMode: TradeCalcMode.CFD,
      marginCalcMode: TradeCalcMode.CFD,
      tradeExecutionMode: SymbolExecutionMode.MARKET,
      lastPrice: 68000,
      bid: 67999.5,
      ask: 68000.5,
      quoteCurrency: "USD",
      baseCurrency: "BTC",
      profitCurrency: "USD",
      marginCurrency: "USD",
    },
  ];

  for (const instrument of seedInstruments) {
    await prisma.instrument.upsert({
      where: { symbol: instrument.symbol },
      update: {
        ...instrument,
        isActive: true,
        defaultFillPolicy: OrderFillingType.RETURN,
      },
      create: {
        ...instrument,
        isActive: true,
        defaultFillPolicy: OrderFillingType.RETURN,
      },
    });
  }

  const instruments = await prisma.instrument.findMany({
    where: {
      isActive: true,
    },
    select: {
      id: true,
    },
  });

  for (const instrument of instruments) {
    await prisma.groupSymbolConfig.upsert({
      where: {
        groupId_instrumentId: {
          groupId,
          instrumentId: instrument.id,
        },
      },
      update: {
        tradeMode: SymbolTradeMode.FULL,
        executionMode: SymbolExecutionMode.MARKET,
        fillPolicy: OrderFillingType.RETURN,
        minVolume: 0.01,
        maxVolume: 100,
        volumeStep: 0.01,
        maxPerTrade: 10,
        allowMarketOrders: true,
        allowLimitOrders: true,
        allowStopOrders: true,
        allowStopLimitOrders: true,
        allowSL: true,
        allowTP: true,
        allowGTC: true,
        allowGTD: true,
        allowIOC: true,
        allowFOK: true,
        allowReturnFill: true,
        stopsLevelPoints: 0,
        freezeLevelPoints: 0,
      },
      create: {
        groupId,
        instrumentId: instrument.id,
        tradeMode: SymbolTradeMode.FULL,
        executionMode: SymbolExecutionMode.MARKET,
        fillPolicy: OrderFillingType.RETURN,
        minVolume: 0.01,
        maxVolume: 100,
        volumeStep: 0.01,
        maxPerTrade: 10,
        allowMarketOrders: true,
        allowLimitOrders: true,
        allowStopOrders: true,
        allowStopLimitOrders: true,
        allowSL: true,
        allowTP: true,
        allowGTC: true,
        allowGTD: true,
        allowIOC: true,
        allowFOK: true,
        allowReturnFill: true,
        stopsLevelPoints: 0,
        freezeLevelPoints: 0,
      },
    });
  }
}

async function seedAccountSnapshot(accountId: string) {
  await prisma.accountMetricSnapshot.upsert({
    where: {
      accountId_capturedAt: {
        accountId,
        capturedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    },
    update: {
      balance: 100000,
      credit: 0,
      equity: 100000,
      usedMargin: 0,
      freeMargin: 100000,
      marginLevel: 0,
    },
    create: {
      accountId,
      capturedAt: new Date("2026-01-01T00:00:00.000Z"),
      balance: 100000,
      credit: 0,
      equity: 100000,
      usedMargin: 0,
      freeMargin: 100000,
      marginLevel: 0,
    },
  });
}

async function main() {
  console.log("Starting database seeding...");

  const plainPassword = SEEDED_APP_PASSWORD;
  const hashedPassword = await Bun.password.hash(plainPassword);
  const hashedTraderPassword = await Bun.password.hash(SEEDED_TRADER_PASSWORD);
  const hashedInvestorPassword = await Bun.password.hash(
    SEEDED_INVESTOR_PASSWORD,
  );

  const vendor = await upsertVendor();
  const role = await upsertRole();
  const staff = await upsertStaff(vendor.id, role.id, hashedPassword);
  await upsertStaffUserIdSeries(staff.id);
  const server = await upsertServer();
  const user = await upsertUser(vendor.id, staff.id, hashedPassword);
  const tradingGroup = await upsertTradingGroup(vendor.id, staff.id, server.id);
  const tradingAccount = await upsertTradingAccount({
    userId: user.id,
    vendorId: vendor.id,
    groupId: tradingGroup.id,
    serverId: server.id,
    traderPasswordHash: hashedTraderPassword,
    investorPasswordHash: hashedInvestorPassword,
  });

  await upsertLedgerAccounts(tradingAccount.id, vendor.id);
  await upsertInstrumentsAndPermissions(tradingGroup.id);
  await seedAccountSnapshot(tradingAccount.id);

  console.log("Seed complete:", {
    vendor: vendor.name,
    role: role.name,
    staffEmail: staff.email,
    userEmail: user.email,
    accountId: tradingAccount.id,
    accountLogin: tradingAccount.login,
    group: tradingGroup.name,
    server: server.serverKey,
    appPassword: plainPassword,
    traderPassword: SEEDED_TRADER_PASSWORD,
    investorPassword: SEEDED_INVESTOR_PASSWORD,
  });
}

main()
  .catch((error) => {
    console.error("Error seeding database:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });