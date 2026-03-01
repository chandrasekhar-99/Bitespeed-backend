// routes/identity.ts
import { Router } from "express";
import { identifyContact } from "../services/contactService";
import prisma from "../utils/prismaClient";

const router = Router();

// POST /identify → create/find primary & secondary contacts
router.post("/identify", identifyContact);

// GET /contacts → flat list of all contacts
router.get("/contacts", async (req, res) => {
  try {
    const contacts = await prisma.contact.findMany({
      orderBy: { createdAt: "asc" },
    });

    res.json({ contacts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// GET /contacts/nested → primary + linked secondaries
router.get("/contacts/nested", async (req, res) => {
  try {
    // fetch all primary contacts
    const primaries = await prisma.contact.findMany({
      where: { linkPrecedence: "primary" },
      orderBy: { createdAt: "asc" },
    });

    const result = [];
    for (const primary of primaries) {
      const secondaries = await prisma.contact.findMany({
        where: { linkedId: primary.id },
        orderBy: { createdAt: "asc" },
      });

      result.push({
        primaryId: primary.id,
        email: primary.email,
        phoneNumber: primary.phoneNumber,
        secondaryContacts: secondaries.map(s => ({
          id: s.id,
          email: s.email,
          phoneNumber: s.phoneNumber,
        })),
      });
    }

    res.json({ contacts: result });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;