import { VendorService } from '../services/vendor.service';

const vendorService = new VendorService();

export const vendorController = {
  getVendors: async () => {
    return await vendorService.getAllVendors();
  },

  getVendor: async ({ params: { id }, set }: any) => {
    const vendor = await vendorService.getVendorById(id);
    if (!vendor) {
      set.status = 404;
      return { status: 'error', message: 'Vendor not found' };
    }
    return vendor;
  },
};
