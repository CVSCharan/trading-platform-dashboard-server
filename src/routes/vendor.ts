import { Elysia, t } from 'elysia';
import { vendorController } from '../controllers/vendor.controller';

export const vendorRoutes = new Elysia({ prefix: '/vendors' })
  .get('/', vendorController.getVendors, {
    detail: {
      tags: ['Vendors'],
      summary: 'Get all vendors',
    }
  })
  .get('/:id', vendorController.getVendor, {
    params: t.Object({
      id: t.String(),
    }),
    detail: {
      tags: ['Vendors'],
      summary: 'Get vendor by ID',
    }
  });
