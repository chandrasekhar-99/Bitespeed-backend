import { Request, Response } from "express";
import prisma from "../utils/prismaClient";

export const identifyContact = async (req: Request, res: Response) => {
  try {
    const { email, phoneNumber } = req.body;

    if (!email && !phoneNumber) {
      return res.status(400).json({
        error: "Email or phoneNumber is required",
      });
    }

    // 1️⃣ Find all contacts matching email or phone
    const existingContacts = await prisma.contact.findMany({
      where: {
        OR: [
          { email: email || undefined },
          { phoneNumber: phoneNumber || undefined },
        ],
      },
      orderBy: { createdAt: "asc" },
    });

    // 2️⃣ No existing → create new primary
    if (existingContacts.length === 0) {
      const newContact = await prisma.contact.create({
        data: { email, phoneNumber, linkPrecedence: "primary" },
      });

      return res.json({
        contact: {
          primaryContatctId: newContact.id,
          emails: email ? [email] : [],
          phoneNumbers: phoneNumber ? [phoneNumber] : [],
          secondaryContactIds: [],
        },
      });
    }

    // 3️⃣ Determine primary contact (oldest primary)
    const primary =
      existingContacts.find((c) => c.linkPrecedence === "primary") ||
      existingContacts[0];

    // 4️⃣ Get all contacts already linked to this primary
    const linkedContacts = await prisma.contact.findMany({
      where: {
        OR: [
          { id: primary.id },
          { linkedId: primary.id },
        ],
      },
      orderBy: { createdAt: "asc" },
    });

    // 5️⃣ Check if incoming info is new
    const emailsSet = new Set(linkedContacts.map(c => c.email).filter(Boolean));
    const phonesSet = new Set(linkedContacts.map(c => c.phoneNumber).filter(Boolean));

    // 6️⃣ Create secondary contact if new email or phone
    if ((email && !emailsSet.has(email)) || (phoneNumber && !phonesSet.has(phoneNumber))) {
      await prisma.contact.create({
        data: {
          email,
          phoneNumber,
          linkPrecedence: "secondary",
          linkedId: primary.id,
        },
      });
    }

    // 7️⃣ Fetch all linked contacts again (to include secondary just created)
    const updatedLinkedContacts = await prisma.contact.findMany({
      where: {
        OR: [
          { id: primary.id },
          { linkedId: primary.id },
        ],
      },
      orderBy: { createdAt: "asc" },
    });

    const emails = [...new Set(updatedLinkedContacts.map(c => c.email).filter(Boolean))];
    const phoneNumbers = [...new Set(updatedLinkedContacts.map(c => c.phoneNumber).filter(Boolean))];
    const secondaryContactIds = updatedLinkedContacts
      .filter(c => c.linkPrecedence === "secondary")
      .map(c => c.id);

    return res.json({
      contact: {
        primaryContatctId: primary.id,
        emails,
        phoneNumbers,
        secondaryContactIds,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};