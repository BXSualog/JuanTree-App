import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "Demo1234!";
const DEMO_TREE_COUNT = 1000;

const DEMO_SPECIES = ["Narra", "Mahogany", "Ipil-ipil", "Gmelina", "Mango"];
const DEMO_STATUSES = ["HEALTHY", "HEALTHY", "HEALTHY", "MONITORING", "AT_RISK"] as const;

function randomInRange(min: number, max: number) {
  return min + Math.random() * (max - min);
}

function buildDemoTree(
  plotId: string,
  index: number,
  stewardId: string,
  overrides: Partial<{
    lat: number;
    lng: number;
    species: string;
    heightM: number;
    ageYears: number;
    status: (typeof DEMO_STATUSES)[number];
    soilMoistureLevel: number;
    lastMeasuredDaysAgo: number;
  }> = {},
) {
  const tagCode = `JT-${String(index).padStart(4, "0")}`;
  const ageYears = overrides.ageYears ?? randomInRange(1, 5);
  const lastMeasuredDaysAgo = overrides.lastMeasuredDaysAgo ?? index % 30;

  return {
    plotId,
    tagCode,
    lat: overrides.lat ?? randomInRange(14.2683, 14.2703),
    lng: overrides.lng ?? randomInRange(121.4099, 121.4127),
    species: overrides.species ?? DEMO_SPECIES[index % DEMO_SPECIES.length],
    heightM: overrides.heightM ?? randomInRange(2, 6),
    ageYears,
    plantedAt: new Date(Date.now() - ageYears * 365 * 24 * 60 * 60 * 1000),
    status: overrides.status ?? DEMO_STATUSES[index % DEMO_STATUSES.length],
    soilMoistureLevel: overrides.soilMoistureLevel ?? (2 + (index % 4)),
    lastMeasuredAt: new Date(Date.now() - lastMeasuredDaysAgo * 24 * 60 * 60 * 1000),
    updatedByStewardId: stewardId,
  };
}

async function main() {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  await prisma.message.deleteMany();
  await prisma.conversation.deleteMany();
  await prisma.treeEvent.deleteMany();
  await prisma.inoculationEvent.deleteMany();
  await prisma.partnerAccessToken.deleteMany();
  await prisma.treeMetricHistory.deleteMany();
  await prisma.visitPhoto.deleteMany();
  await prisma.fieldVisit.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.stewardAssignment.deleteMany();
  await prisma.investment.deleteMany();
  await prisma.tree.deleteMany();
  await prisma.treePlot.deleteMany();
  await prisma.stewardApplication.deleteMany();
  await prisma.investorAccessCode.deleteMany();
  await prisma.userSession.deleteMany();
  await prisma.user.deleteMany();

  const admin = await prisma.user.create({
    data: {
      email: "admin@aquillarai.ph",
      passwordHash,
      fullName: "AquillarAi Admin",
      role: "ADMIN",
    },
  });

  const investor = await prisma.user.create({
    data: {
      email: "investor@aquillarai.ph",
      passwordHash,
      fullName: "Brynn Santos",
      role: "INVESTOR",
    },
  });

  const steward = await prisma.user.create({
    data: {
      email: "maria@aquillarai.ph",
      passwordHash,
      fullName: "Maria Steward",
      role: "STEWARD",
    },
  });

  const regularUser = await prisma.user.create({
    data: {
      email: "user@aquillarai.ph",
      passwordHash,
      fullName: "Ana Plant Doctor",
      role: "USER",
    },
  });

  await prisma.investorAccessCode.createMany({
    data: [
      {
        code: "INVEST-2026-DEMO",
        label: "Demo investor access code",
      },
      {
        code: "INVEST-BRYNN-01",
        assignedEmail: "brynn@example.com",
        label: "Reserved for Brynn upgrade test",
        createdById: admin.id,
      },
    ],
  });

  const plot = await prisma.treePlot.create({
    data: {
      name: "Laguna Plot A",
      hectares: 1.25,
      centerLat: 14.2691,
      centerLng: 121.4113,
      species: "Mixed native",
      status: "ACTIVE",
      boundaryGeojson: {
        type: "Polygon",
        coordinates: [
          [
            [121.4098, 14.2682],
            [121.4128, 14.2682],
            [121.4128, 14.2704],
            [121.4098, 14.2704],
            [121.4098, 14.2682],
          ],
        ],
      },
    },
  });

  const heroTrees = [
    buildDemoTree(plot.id, 1, steward.id, {
      lat: 14.2694,
      lng: 121.4108,
      species: "Narra",
      heightM: 4.2,
      ageYears: 3.2,
      status: "HEALTHY",
      soilMoistureLevel: 4,
      lastMeasuredDaysAgo: 2,
    }),
    buildDemoTree(plot.id, 2, steward.id, {
      lat: 14.2687,
      lng: 121.4119,
      species: "Mahogany",
      heightM: 3.8,
      ageYears: 2.1,
      status: "MONITORING",
      soilMoistureLevel: 3,
      lastMeasuredDaysAgo: 8,
    }),
    buildDemoTree(plot.id, 3, steward.id, {
      lat: 14.2698,
      lng: 121.4124,
      species: "Ipil-ipil",
      heightM: 3.5,
      ageYears: 1.8,
      status: "HEALTHY",
      soilMoistureLevel: 4,
      lastMeasuredDaysAgo: 1,
    }),
  ];

  const bulkTrees = Array.from({ length: DEMO_TREE_COUNT - heroTrees.length }, (_, offset) =>
    buildDemoTree(plot.id, offset + heroTrees.length + 1, steward.id),
  );

  await prisma.tree.createMany({ data: bulkTrees });

  const trees = await Promise.all(
    heroTrees.map((data) => prisma.tree.create({ data })),
  );

  await prisma.investment.create({
    data: {
      investorId: investor.id,
      plotId: plot.id,
      hectaresOwned: 1.0,
      amountPaid: 250000,
    },
  });

  await prisma.stewardAssignment.create({
    data: {
      stewardId: steward.id,
      plotId: plot.id,
      assignedById: admin.id,
      active: true,
    },
  });

  const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);

  const visits = await Promise.all([
    prisma.fieldVisit.create({
      data: {
        stewardId: steward.id,
        plotId: plot.id,
        treeId: trees[0].id,
        visitedAt: twoHoursAgo,
        lat: 14.2694,
        lng: 121.4108,
        accuracyM: 8,
        notes: "Tree JT-0001 looks healthy after today's visit.",
        healthScore: 92,
      },
    }),
    prisma.fieldVisit.create({
      data: {
        stewardId: steward.id,
        plotId: plot.id,
        visitedAt: yesterday,
        lat: 14.2691,
        lng: 121.4113,
        accuracyM: 12,
        notes: `Checked ${DEMO_TREE_COUNT} trees across Laguna Plot A`,
        healthScore: 88,
      },
    }),
    prisma.fieldVisit.create({
      data: {
        stewardId: steward.id,
        plotId: plot.id,
        treeId: trees[0].id,
        visitedAt: twoDaysAgo,
        lat: 14.2694,
        lng: 121.4108,
        accuracyM: 6,
        notes: "Grew 12 cm since last visit",
        healthScore: 90,
      },
    }),
    prisma.fieldVisit.create({
      data: {
        stewardId: steward.id,
        plotId: plot.id,
        treeId: trees[2].id,
        visitedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        lat: 14.2698,
        lng: 121.4124,
        accuracyM: 5,
        notes: "Ipil-ipil canopy check",
        healthScore: 94,
      },
    }),
  ]);

  await prisma.visitPhoto.createMany({
    data: [
      {
        visitId: visits[0].id,
        storageUrl: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800&q=80",
        capturedAt: twoHoursAgo,
      },
      {
        visitId: visits[3].id,
        storageUrl: "https://images.unsplash.com/photo-1513836279014-a89f9a76c086?w=800&q=80",
        capturedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      },
      {
        visitId: visits[1].id,
        storageUrl: "https://images.unsplash.com/photo-1502082553048-f009c37129b9?w=800&q=80",
        capturedAt: yesterday,
      },
    ],
  });

  const conversation = await prisma.conversation.create({
    data: {
      investorId: investor.id,
      stewardId: steward.id,
      plotId: plot.id,
      lastMessageAt: twoHoursAgo,
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conversation.id,
        senderId: steward.id,
        body: "The soil moisture in the northern sector is lower than usual. Can you review the irrigation schedule?",
        createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000),
      },
      {
        conversationId: conversation.id,
        senderId: investor.id,
        body: "Thanks Maria. I'll check the plot this weekend and confirm.",
        createdAt: new Date(Date.now() - 2.5 * 60 * 60 * 1000),
      },
      {
        conversationId: conversation.id,
        senderId: steward.id,
        body: "Tree JT-0001 looks healthy after today's visit.",
        createdAt: twoHoursAgo,
      },
    ],
  });

  console.log(`Seed complete (${DEMO_TREE_COUNT} trees in Laguna Plot A).`);
  console.log("");
  console.log("Demo accounts (password for all: Demo1234!)");
  console.log("  Regular user: " + regularUser.email);
  console.log("  Co-Planter:   investor@aquillarai.ph");
  console.log("  Steward:      maria@aquillarai.ph");
  console.log("  Admin:        admin@aquillarai.ph");
  console.log("");
  console.log("Co-Planter access codes (for regular users):");
  console.log("  INVEST-2026-DEMO");
  console.log("  INVEST-BRYNN-01");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
