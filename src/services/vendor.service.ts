import { prisma } from '../config/db';

export class VendorService {
  async getAllVendors() {
    return prisma.vendor.findMany({
      take: 20,
      orderBy: { createdAt: 'desc' },
    });
  }

  async getVendorById(id: string) {
    return prisma.vendor.findUnique({
      where: { id },
    });
  }
}
