// sslcommerz-lts প্যাকেজের জন্য স্ট্রিক্ট টাইপস্ক্রিপ্ট ডিক্লারেশন
declare module "sslcommerz-lts" {
  export interface SslCommerzInitPayload {
    total_amount: number;
    currency: string;
    tran_id: string;
    success_url: string;
    fail_url: string;
    cancel_url: string;
    ipn_url: string;
    shipping_method: string;
    product_name: string;
    product_category: string;
    product_profile: string;
    cus_name: string;
    cus_email: string;
    cus_add1: string;
    cus_add2: string;
    cus_city: string;
    cus_state: string;
    cus_postcode: string | number;
    cus_country: string;
    cus_phone: string;
    cus_fax: string;
    ship_name: string;
    ship_add1: string;
    ship_add2: string;
    ship_city: string;
    ship_state: string;
    ship_postcode: string | number;
    ship_country: string;
    [key: string]: string | number | boolean | undefined;
  }

  export interface SslCommerzInitResponse {
    status?: string;
    failedreason?: string;
    GatewayPageURL?: string;
    [key: string]: unknown;
  }

  export interface SslCommerzValidatePayload {
    val_id: string;
  }

  export interface SslCommerzValidateResponse {
    status?: string;
    tran_id?: string;
    val_id?: string;
    amount?: string;
    store_amount?: string;
    currency?: string;
    [key: string]: unknown;
  }

  export default class SSLCommerzPayment {
    constructor(
      storeId: string | undefined,
      storePassword: string | undefined,
      isLive?: boolean,
    );
    init(data: SslCommerzInitPayload): Promise<SslCommerzInitResponse>;
    validate(
      data: SslCommerzValidatePayload,
    ): Promise<SslCommerzValidateResponse>;
  }
}
