/**
 * Master E-Commerce Email Template & Automation Specification
 * Complete 245 Core Email Template Register (Categories A to N: EM-001 through EM-245)
 * Master Responsive HTML Email Layout, Component Library, Signatures & Automation Rules
 */

export interface EmailCategoryMeta {
  code: string;
  name: string;
  description: string;
  range: string;
}

export const EMAIL_CATEGORIES: EmailCategoryMeta[] = [
  { code: "A", name: "Customer Account Management", description: "Registration, verification, OTPs, security alerts & account lifecycles", range: "EM-001 - EM-015" },
  { code: "B", name: "Shopping Cart & Wishlist", description: "Cart abandonment recovery, price changes, back-in-stock & saved carts", range: "EM-016 - EM-025" },
  { code: "C", name: "Order Management", description: "Confirmation, fulfillment milestones, delays, cancellations & custom orders", range: "EM-026 - EM-045" },
  { code: "D", name: "Payment & Financial Transactions", description: "Receipts, tax invoices, installments, balance reminders & debit/credit notes", range: "EM-046 - EM-065" },
  { code: "E", name: "Shipping & Delivery", description: "Tracking, courier handovers, out for delivery, collection & proof of delivery", range: "EM-066 - EM-085" },
  { code: "F", name: "Returns, Exchanges & Refunds", description: "RMA processing, inspections, exchange dispatches, refunds & store credits", range: "EM-086 - EM-103" },
  { code: "G", name: "Promotions, Vouchers & Gifts", description: "Discounts, welcome vouchers, flash sales, gift boxes & digital gift cards", range: "EM-104 - EM-130" },
  { code: "H", name: "Loyalty & Membership", description: "Points earned/redeemed, tier upgrades, VIP access & referral rewards", range: "EM-131 - EM-147" },
  { code: "I", name: "Product Discovery & Recommendations", description: "New arrivals, trending curations, price-drop alerts & complete-the-room sets", range: "EM-148 - EM-162" },
  { code: "J", name: "Warranty & After-Sales Services", description: "Certificates, coverage expiry, claim workflows & scheduled maintenance", range: "EM-163 - EM-180" },
  { code: "K", name: "Installation & Professional Services", description: "Technician assignments, site measurements, interior design bookings & progress", range: "EM-181 - EM-196" },
  { code: "L", name: "Customer Service & Feedback", description: "Inquiry triage, support tickets, complaints resolution & verified reviews", range: "EM-197 - EM-211" },
  { code: "M", name: "B2B, Wholesale & Quotations", description: "RFQs, formal commercial bids, contract approvals & purchase orders", range: "EM-212 - EM-226" },
  { code: "N", name: "Internal Administration", description: "Executive sales digests, low-stock triggers, payment failures & system alerts", range: "EM-227 - EM-245" },
];

export type DepartmentKey =
  | "customer_service"
  | "orders"
  | "payments"
  | "delivery"
  | "marketing"
  | "sales"
  | "warranty"
  | "maintenance"
  | "quotations"
  | "account_security"
  | "general_notifications";

export interface DepartmentSignature {
  key: DepartmentKey;
  departmentName: string;
  signatureName: string;
  senderAddress: string;
  replyToAddress?: string;
  phone: string;
  supportHours: string;
}

export const DEPARTMENT_SIGNATURES: Record<DepartmentKey, DepartmentSignature> = {
  customer_service: {
    key: "customer_service",
    departmentName: "Customer Experience Team",
    signatureName: "Customer Experience Team",
    senderAddress: "care@innovistafabriconix.lk",
    replyToAddress: "care@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Sat 8:30 AM - 6:00 PM",
  },
  orders: {
    key: "orders",
    departmentName: "Order Fulfillment & Management Team",
    signatureName: "Order Management Team",
    senderAddress: "orders@innovistafabriconix.lk",
    replyToAddress: "orders@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Sat 8:00 AM - 7:00 PM",
  },
  payments: {
    key: "payments",
    departmentName: "Finance & Accounts Team",
    signatureName: "Finance & Payments Team",
    senderAddress: "payments@innovistafabriconix.lk",
    replyToAddress: "finance@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Fri 9:00 AM - 5:00 PM",
  },
  delivery: {
    key: "delivery",
    departmentName: "Logistics & Site Dispatch Team",
    signatureName: "Logistics & Delivery Team",
    senderAddress: "delivery@innovistafabriconix.lk",
    replyToAddress: "logistics@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Daily 7:30 AM - 8:00 PM",
  },
  marketing: {
    key: "marketing",
    departmentName: "Brand & Rewards Team",
    signatureName: "Marketing & Rewards Team",
    senderAddress: "offers@innovistafabriconix.lk",
    replyToAddress: "offers@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Fri 9:00 AM - 6:00 PM",
  },
  sales: {
    key: "sales",
    departmentName: "Architectural Sales & Consulting Team",
    signatureName: "Sales & Business Development Team",
    senderAddress: "sales@innovistafabriconix.lk",
    replyToAddress: "sales@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Sat 8:30 AM - 6:30 PM",
  },
  warranty: {
    key: "warranty",
    departmentName: "Quality Assurance & Warranty Services",
    signatureName: "Warranty & After-Sales Team",
    senderAddress: "warranty@innovistafabriconix.lk",
    replyToAddress: "warranty@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Fri 9:00 AM - 5:30 PM",
  },
  maintenance: {
    key: "maintenance",
    departmentName: "Technical Services & Field Operations",
    signatureName: "Technical Services Team",
    senderAddress: "maintenance@innovistafabriconix.lk",
    replyToAddress: "service@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "24/7 Priority Emergency Support",
  },
  quotations: {
    key: "quotations",
    departmentName: "Commercial Estimating & Contracts Desk",
    signatureName: "Corporate Sales Team",
    senderAddress: "quotations@innovistafabriconix.lk",
    replyToAddress: "rfq@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Mon-Fri 8:30 AM - 6:00 PM",
  },
  account_security: {
    key: "account_security",
    departmentName: "Information Security & Identity Operations",
    signatureName: "Account Security Team",
    senderAddress: "security@innovistafabriconix.lk",
    replyToAddress: "security@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Automated 24/7 Security Operations",
  },
  general_notifications: {
    key: "general_notifications",
    departmentName: "Automated Communications Service",
    signatureName: "Notification Services",
    senderAddress: "notifications@innovistafabriconix.lk",
    replyToAddress: "care@innovistafabriconix.lk",
    phone: "+94 76 081 8098",
    supportHours: "Automated Dispatch System",
  },
};

export type EmailTemplateType = "TRANSACTIONAL" | "MARKETING" | "SECURITY" | "OPERATIONAL" | "ADMINISTRATIVE";

export interface MasterEmailTemplate {
  id: string; // e.g. "EM-001"
  code: string;
  name: string;
  category: string; // "A" | "B" | "C" ... "N"
  categoryName: string;
  trigger: string;
  type: EmailTemplateType;
  subject: string;
  preheader: string;
  heading: string;
  bodyHtml: string;
  bodyText: string;
  ctaText: string;
  ctaUrl: string;
  departmentKey: DepartmentKey;
  variables: string[];
  isActive: boolean;
  version: number;
  updatedAt: string;
}

export interface MasterEmailBrandConfig {
  brandName: string;
  brandPrimaryColor: string;
  brandSecondaryColor: string;
  companyLegalName: string;
  companyAddress: string;
  companyRegistrationNumber: string;
  companyLogoUrl: string;
  websiteUrl: string;
  websiteDomain: string;
  supportEmail: string;
  supportPhone: string;
  whatsappUrl: string;
  customerSupportUrl: string;
  helpCenterUrl: string;
  privacyPolicyUrl: string;
  emailPreferencesUrl: string;
  unsubscribeUrl: string;
}

export const DEFAULT_BRAND_CONFIG: MasterEmailBrandConfig = {
  brandName: "Innovista Fabriconix",
  brandPrimaryColor: "#00A68D",
  brandSecondaryColor: "#0e4b5d",
  companyLegalName: "Innovista Fabriconix (Pvt) Ltd",
  companyAddress: "No. 48/B, Industrial Zone, Katuwawala, Boralesgamuwa, Sri Lanka",
  companyRegistrationNumber: "PV-00289140 / LK-VAT-8914022",
  companyLogoUrl: "https://www.innovistafabriconix.lk/assets/logo/CompanyLogo.png",
  websiteUrl: "https://www.innovistafabriconix.lk",
  websiteDomain: "innovistafabriconix.lk",
  supportEmail: "care@innovistafabriconix.lk",
  supportPhone: "+94 76 081 8098",
  whatsappUrl: "https://wa.me/94760818098",
  customerSupportUrl: "https://www.innovistafabriconix.lk/#/contact",
  helpCenterUrl: "https://www.innovistafabriconix.lk/#/resources",
  privacyPolicyUrl: "https://www.innovistafabriconix.lk/#/resources",
  emailPreferencesUrl: "https://www.innovistafabriconix.lk/#/profile",
  unsubscribeUrl: "https://www.innovistafabriconix.lk/#/profile",
};

export interface AutomationRuleConfig {
  id: string;
  name: string;
  templateId: string;
  triggerEvent: string;
  thresholdValue: number;
  thresholdUnit: "MINUTES" | "HOURS" | "DAYS" | "PERCENT";
  isEnabled: boolean;
  frequencyLimitPerUserDays?: number;
  description: string;
}

export const DEFAULT_AUTOMATION_RULES: AutomationRuleConfig[] = [
  { id: "AR-001", name: "First Cart Reminder", templateId: "EM-017", triggerEvent: "CART_ABANDONED", thresholdValue: 1, thresholdUnit: "HOURS", isEnabled: true, description: "Sent 1 hour after cart inactivity with high-intent checkout link." },
  { id: "AR-002", name: "Second Cart Reminder", templateId: "EM-018", triggerEvent: "CART_ABANDONED", thresholdValue: 24, thresholdUnit: "HOURS", isEnabled: true, description: "Sent 24 hours after abandonment highlighting item reservation status." },
  { id: "AR-003", name: "Final Cart Promotional Offer", templateId: "EM-019", triggerEvent: "CART_ABANDONED", thresholdValue: 72, thresholdUnit: "HOURS", isEnabled: true, description: "Sent 72 hours later offering an exclusive discount voucher." },
  { id: "AR-004", name: "Voucher Expiry Reminder (7 Days)", templateId: "EM-107", triggerEvent: "VOUCHER_EXPIRY_APPROACHING", thresholdValue: 7, thresholdUnit: "DAYS", isEnabled: true, description: "Notifies customer 7 days prior to voucher forfeiture." },
  { id: "AR-005", name: "Voucher Expiry Reminder (24 Hours)", templateId: "EM-107", triggerEvent: "VOUCHER_EXPIRY_URGENT", thresholdValue: 24, thresholdUnit: "HOURS", isEnabled: true, description: "Urgent 24-hour final notice to redeem savings." },
  { id: "AR-006", name: "Warranty Expiry Reminder (90 Days)", templateId: "EM-166", triggerEvent: "WARRANTY_EXPIRY_ADVANCE", thresholdValue: 90, thresholdUnit: "DAYS", isEnabled: true, description: "Early renewal/extended warranty advisory." },
  { id: "AR-007", name: "Warranty Expiry Reminder (30 Days)", templateId: "EM-166", triggerEvent: "WARRANTY_EXPIRY_STANDARD", thresholdValue: 30, thresholdUnit: "DAYS", isEnabled: true, description: "Standard coverage conclusion notification." },
  { id: "AR-008", name: "Warranty Expiry Reminder (7 Days)", templateId: "EM-166", triggerEvent: "WARRANTY_EXPIRY_FINAL", thresholdValue: 7, thresholdUnit: "DAYS", isEnabled: true, description: "Final call for inspection claim under original warranty." },
  { id: "AR-009", name: "Maintenance Reminder (30 Days)", templateId: "EM-176", triggerEvent: "MAINTENANCE_DUE_ADVANCE", thresholdValue: 30, thresholdUnit: "DAYS", isEnabled: true, description: "Scheduled servicing reminder for architectural systems." },
  { id: "AR-010", name: "Maintenance Reminder (7 Days)", templateId: "EM-176", triggerEvent: "MAINTENANCE_DUE_URGENT", thresholdValue: 7, thresholdUnit: "DAYS", isEnabled: true, description: "Urgent booking prompt for annual lubrication and alignment." },
  { id: "AR-011", name: "Payment Reminder (24 Hours)", templateId: "EM-053", triggerEvent: "PAYMENT_PENDING", thresholdValue: 24, thresholdUnit: "HOURS", isEnabled: true, description: "Polite reminder after order booking awaiting bank slip or gateway." },
  { id: "AR-012", name: "Quotation Expiry Reminder (3 Days)", templateId: "EM-218", triggerEvent: "QUOTATION_EXPIRING", thresholdValue: 3, thresholdUnit: "DAYS", isEnabled: true, description: "Notifies commercial client 3 days before price quote locks expire." },
  { id: "AR-013", name: "Product Review Request (7 Days)", templateId: "EM-208", triggerEvent: "ORDER_DELIVERED", thresholdValue: 7, thresholdUnit: "DAYS", isEnabled: true, description: "Follows up 7 days post-handover to capture authentic reviews." },
  { id: "AR-014", name: "Customer Reactivation (90 Days)", templateId: "EM-015", triggerEvent: "CUSTOMER_INACTIVE", thresholdValue: 90, thresholdUnit: "DAYS", isEnabled: true, description: "Re-engages accounts with 90 days of quiet status." },
  { id: "AR-015", name: "Price-Drop Alert Threshold", templateId: "EM-155", triggerEvent: "PRICE_REDUCED", thresholdValue: 5, thresholdUnit: "PERCENT", isEnabled: true, description: "Alerts wishlist & viewing customers when price drops by >= 5%." },
  { id: "AR-016", name: "Loyalty Points Expiry Reminder", templateId: "EM-134", triggerEvent: "POINTS_EXPIRING", thresholdValue: 30, thresholdUnit: "DAYS", isEnabled: true, description: "Warns VIP customers 30 and 7 days prior to tier point sunset." },
  { id: "AR-017", name: "Marketing Campaign Frequency Cap", templateId: "EM-105", triggerEvent: "CAMPAIGN_BROADCAST", thresholdValue: 3, thresholdUnit: "DAYS", isEnabled: true, frequencyLimitPerUserDays: 3, description: "Restricts promotional broadcasts to a maximum of 3 per week per customer." },
  { id: "AR-018", name: "Email OTP Code Validity", templateId: "EM-003", triggerEvent: "OTP_REQUESTED", thresholdValue: 5, thresholdUnit: "MINUTES", isEnabled: true, description: "One-time security passwords expire in 5 minutes." },
  { id: "AR-019", name: "Password Reset Token Validity", templateId: "EM-004", triggerEvent: "PASSWORD_RESET", thresholdValue: 30, thresholdUnit: "MINUTES", isEnabled: true, description: "Cryptographic password reset tokens remain valid for 30 minutes." },
  { id: "AR-020", name: "Automated Retry Limit on Bounce", templateId: "EM-242", triggerEvent: "TRANSIENT_FAILURE", thresholdValue: 5, thresholdUnit: "MINUTES", isEnabled: true, description: "Exponential backoff retries transient delivery failures up to 5 times." },
];

// Helper to create all 245 templates programmatically with rich default copy, preheader, HTML and tokens
function buildMasterTemplates(): MasterEmailTemplate[] {
  const templates: MasterEmailTemplate[] = [];

  const add = (
    id: string,
    category: string,
    name: string,
    trigger: string,
    type: EmailTemplateType,
    departmentKey: DepartmentKey,
    subject: string,
    preheader: string,
    heading: string,
    bodyHtml: string,
    ctaText: string,
    ctaUrl: string,
    variables: string[]
  ) => {
    const catMeta = EMAIL_CATEGORIES.find((c) => c.code === category) || {
      name: "General",
    };
    const bodyText = bodyHtml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    templates.push({
      id,
      code: id,
      name,
      category,
      categoryName: catMeta.name,
      trigger,
      type,
      subject,
      preheader,
      heading,
      bodyHtml,
      bodyText,
      ctaText,
      ctaUrl,
      departmentKey,
      variables,
      isActive: true,
      version: 1,
      updatedAt: "2026-12-07T00:00:00Z",
    });
  };

  // --- Category A: Customer Account Management (EM-001 to EM-015) ---
  add("EM-001", "A", "Welcome to our store", "Successful registration", "TRANSACTIONAL", "marketing",
    "Welcome to {{brand_name}}, {{customer_first_name}}!",
    "Discover your new favourite architectural shopping destination.",
    "Welcome to {{brand_name}}!",
    `<p>We are delighted to have you as part of our community. Explore our latest collections, exclusive offers, personalized recommendations and premium customer services.</p>
<div style="background:#F3F4F6;padding:20px;border-radius:8px;margin:20px 0;border-left:4px solid #00A68D;">
<h3 style="margin-top:0;color:#111827;">Your Welcome Reward</h3>
<p style="font-size:24px;font-weight:bold;color:#00A68D;margin:8px 0;">{{welcome_discount}}</p>
<p style="margin:4px 0;">Voucher code: <strong style="letter-spacing:1px;background:#FFF;padding:3px 8px;border-radius:4px;border:1px dashed #00A68D;">{{voucher_code}}</strong></p>
<p style="margin:4px 0;font-size:13px;color:#6B7280;">Valid until: {{voucher_expiry_date}}</p>
</div>
<p>We look forward to making your shopping experience exceptional.</p>`,
    "Start Shopping", "{{website_url}}/#/shop", ["customer_first_name", "welcome_discount", "voucher_code", "voucher_expiry_date"]);

  add("EM-002", "A", "Email address verification", "Account registration", "SECURITY", "account_security",
    "Verify your {{brand_name}} account",
    "Please verify your email address to unlock all account capabilities.",
    "Verify Your Email Address",
    `<p>Thank you for creating an account with {{brand_name}}. Please verify your email address using the secure code below.</p>
<div style="padding:25px;background:#F8FAFC;text-align:center;border-radius:8px;border:1px solid #E2E8F0;margin:20px 0;">
<p style="margin:0;font-size:34px;font-weight:bold;letter-spacing:10px;color:#0e4b5d;">{{verification_code}}</p>
</div>
<p style="font-size:14px;color:#64748B;">This code expires in <strong>{{otp_expiry_minutes}} minutes</strong>.</p>
<p style="font-size:13px;color:#94A3B8;">If you did not request this verification, you may safely ignore this message. Never share your verification code with anyone.</p>`,
    "Verify Email Address", "{{website_url}}/#/CustomerVerify", ["customer_first_name", "verification_code", "otp_expiry_minutes"]);

  add("EM-003", "A", "Email OTP verification", "Verification requested", "SECURITY", "account_security",
    "Your One-Time Verification Passcode (OTP)",
    "Use this 6-digit code to authorize your action.",
    "One-Time Verification Code",
    `<p>You recently requested a security verification code for your {{brand_name}} account.</p>
<div style="padding:20px;background:#EFF6FF;text-align:center;border-radius:8px;margin:20px 0;">
<span style="font-size:32px;font-weight:bold;letter-spacing:8px;color:#1D4ED8;">{{otp_code}}</span>
</div>
<p>This OTP will expire in <strong>5 minutes</strong>. If you did not initiate this request, please secure your account immediately.</p>`,
    "Review Security Activity", "{{website_url}}/#/profile", ["customer_first_name", "otp_code"]);

  add("EM-004", "A", "Password reset request", "Customer forgets password", "SECURITY", "account_security",
    "Reset your {{brand_name}} password",
    "Follow this secure link to set a new password.",
    "Reset Your Password",
    `<p>We received a request to reset the password for your account (<strong>{{customer_email}}</strong>).</p>
<p>Click the button below to choose a strong new password. This reset link is valid for <strong>30 minutes</strong>.</p>
<p style="font-size:13px;color:#6B7280;">If you did not request a password reset, no action is needed and your existing password remains safe.</p>`,
    "Reset My Password", "{{reset_password_url}}", ["customer_first_name", "customer_email", "reset_password_url"]);

  add("EM-005", "A", "Password successfully changed", "Password updated", "SECURITY", "account_security",
    "Your {{brand_name}} password has been updated",
    "Security confirmation that your password was successfully changed.",
    "Password Successfully Changed",
    `<p>The password for your account <strong>{{customer_email}}</strong> was successfully updated on <strong>{{timestamp}}</strong>.</p>
<p>If you made this change, you can safely disregard this notice.</p>
<div style="background:#FEF2F2;border-left:4px solid #DC2626;padding:15px;border-radius:6px;margin:20px 0;">
<p style="margin:0;color:#991B1B;font-size:14px;"><strong>Did not perform this change?</strong> Please contact our Account Security Team immediately at <a href="mailto:{{support_email}}" style="color:#DC2626;">{{support_email}}</a> or call {{support_phone}}.</p>
</div>`,
    "Visit Security Settings", "{{website_url}}/#/profile", ["customer_first_name", "customer_email", "timestamp"]);

  add("EM-006", "A", "Email address changed", "Account email updated", "SECURITY", "account_security",
    "Your account email address was modified",
    "Confirmation of primary contact email change.",
    "Email Address Updated",
    `<p>The primary email address associated with your profile has been updated from <strong>{{old_email}}</strong> to <strong>{{new_email}}</strong>.</p>
<p>All future order confirmations, invoices and communications will be delivered to your new address.</p>`,
    "View Account Profile", "{{website_url}}/#/profile", ["customer_first_name", "old_email", "new_email"]);

  add("EM-007", "A", "Mobile number changed", "Mobile number updated", "SECURITY", "account_security",
    "Your mobile number was updated",
    "Verification of phone number update for dispatch SMS & WhatsApp notifications.",
    "Mobile Number Changed",
    `<p>Your account phone number has been updated to <strong>{{new_phone}}</strong>.</p>
<p>Order dispatch alerts and technician coordination updates will now route to this number.</p>`,
    "Check Contact Info", "{{website_url}}/#/profile", ["customer_first_name", "new_phone"]);

  add("EM-008", "A", "New device login notification", "New device detected", "SECURITY", "account_security",
    "Security Alert: New sign-in detected on your account",
    "A login was registered from a new browser or location.",
    "New Device Sign-In Detected",
    `<p>We noticed a login to your account from a new device or browser:</p>
<table width="100%" cellpadding="8" style="background:#F8FAFC;border-radius:6px;margin:15px 0;">
<tr><td style="color:#64748B;">Device / OS</td><td><strong>{{device_info}}</strong></td></tr>
<tr><td style="color:#64748B;">Browser</td><td><strong>{{browser_name}}</strong></td></tr>
<tr><td style="color:#64748B;">Approximate Location</td><td><strong>{{approx_location}}</strong></td></tr>
<tr><td style="color:#64748B;">IP Address</td><td><strong>{{ip_address}}</strong></td></tr>
<tr><td style="color:#64748B;">Timestamp</td><td><strong>{{timestamp}}</strong></td></tr>
</table>
<p style="font-size:13px;color:#64748B;">If this was you, you can ignore this alert.</p>`,
    "Review Authorized Devices", "{{website_url}}/#/profile", ["customer_first_name", "device_info", "browser_name", "approx_location", "ip_address", "timestamp"]);

  add("EM-009", "A", "Two-factor authentication enabled", "2FA activated", "SECURITY", "account_security",
    "Two-Factor Authentication (2FA) is now active",
    "Your account is now shielded with two-step verification.",
    "2FA Shield Activated",
    `<p>Two-factor authentication has been successfully turned on for your account.</p>
<p>Each time you sign in, a secondary verification code will be requested to ensure only you can access your commercial projects and order invoices.</p>`,
    "Manage Security", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-010", "A", "Account temporarily suspended", "Account restricted", "OPERATIONAL", "account_security",
    "Important: Your {{brand_name}} account has been suspended",
    "Please review this advisory regarding your account access.",
    "Account Status Advisory",
    `<p>Your account has been temporarily restricted due to: <strong>{{suspension_reason}}</strong>.</p>
<p>To restore full access to purchasing and project blueprints, please connect with our compliance desk.</p>`,
    "Contact Compliance Desk", "{{website_url}}/#/contact", ["customer_first_name", "suspension_reason"]);

  add("EM-011", "A", "Account reactivated", "Account restored", "OPERATIONAL", "customer_service",
    "Your {{brand_name}} account is reactivated!",
    "Full access to your account and orders has been restored.",
    "Welcome Back to {{brand_name}}",
    `<p>We are happy to confirm that your account has been fully reactivated. All previously saved designs, wishlists and active quotes are ready for your review.</p>`,
    "Access Your Dashboard", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-012", "A", "Account deletion confirmation", "Deletion requested", "SECURITY", "account_security",
    "Confirmation of account deletion request",
    "Information regarding the erasure of your personal data.",
    "Account Deletion Processing",
    `<p>We have received your formal request to delete your account. In compliance with data privacy regulations, all non-regulatory personal information will be purged within 30 days.</p>`,
    "Contact Support", "{{website_url}}/#/contact", ["customer_first_name"]);

  add("EM-013", "A", "Account details updated", "Profile updated", "TRANSACTIONAL", "customer_service",
    "Your profile information has been updated",
    "Summary of recent modifications to your profile.",
    "Profile Update Confirmed",
    `<p>Your account details were modified on <strong>{{timestamp}}</strong>. Please review your settings to ensure all billing and delivery coordinates remain accurate.</p>`,
    "Review Settings", "{{website_url}}/#/profile", ["customer_first_name", "timestamp"]);

  add("EM-014", "A", "Privacy preference confirmation", "Consent updated", "TRANSACTIONAL", "account_security",
    "Your communication & privacy preferences",
    "Confirmation of updated marketing and analytics consent choices.",
    "Privacy Preferences Saved",
    `<p>We have updated your communication preferences according to your latest selection. You retain full control over promotional emails, order SMS alerts and measurement callbacks.</p>`,
    "Adjust Preferences", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-015", "A", "Inactive account reminder", "Configured inactivity period", "MARKETING", "customer_service",
    "We miss you at {{brand_name}}!",
    "Rediscover our new furniture collections and bespoke architectural solutions.",
    "A Special Welcome-Back Gift for You",
    `<p>It has been a while since your last visit. We've introduced stunning new aluminium partition systems, handcrafted lounge furnishings, and energy-efficient glazing.</p>
<p>Enjoy a <strong>{{reactivation_discount}}</strong> incentive on your next order with code <strong>{{voucher_code}}</strong>.</p>`,
    "Explore New Arrivals", "{{website_url}}/#/shop", ["customer_first_name", "reactivation_discount", "voucher_code"]);

  // --- Category B: Shopping Cart and Wishlist (EM-016 to EM-025) ---
  add("EM-016", "B", "Shopping cart reminder", "Cart inactive", "MARKETING", "marketing",
    "You have items waiting in your cart",
    "Your curated products are saved and ready for checkout.",
    "Items Still In Your Cart",
    `<p>Your architectural and furniture selections are safely preserved in your shopping cart. Return now to complete your order before inventory shifts.</p>
<div style="background:#F8FAFC;padding:15px;border-radius:8px;margin:15px 0;">
<p style="margin:0;">Cart total: <strong>{{currency}} {{cart_total}}</strong></p>
</div>`,
    "Resume Order", "{{website_url}}/#/OrderCart", ["customer_first_name", "currency", "cart_total"]);

  add("EM-017", "B", "Abandoned cart reminder 1", "After 1 hour", "MARKETING", "marketing",
    "Did you forget something special?",
    "Your shopping cart is reserved for a limited time.",
    "You Left Something Beautiful Behind",
    `<p>We noticed you stepped away without finalizing your selection. Your items are currently reserved for you.</p>
{{cart_items_table_html}}
<div style="background:#F8FAFC;padding:15px;border-radius:8px;margin:15px 0;">
<p style="margin:0;">Cart total: <strong style="font-size:18px;color:#0e4b5d;">{{currency}} {{cart_total}}</strong></p>
</div>`,
    "Complete Your Order", "{{website_url}}/#/checkout", ["customer_first_name", "cart_items_table_html", "currency", "cart_total"]);

  add("EM-018", "B", "Abandoned cart reminder 2", "After 24 hours", "MARKETING", "marketing",
    "Still interested in your selections?",
    "Stock is selling fast—secure your curated items today.",
    "Items in Your Cart Are in High Demand",
    `<p>Our workshop fabrication slots are filling quickly. We are holding your items for another 24 hours.</p>
{{cart_items_table_html}}
<p>Need advice on sizing, aperture measurements or custom finishes? Our design team is here to assist.</p>`,
    "Secure My Cart", "{{website_url}}/#/checkout", ["customer_first_name", "cart_items_table_html"]);

  add("EM-019", "B", "Abandoned cart promotional offer", "Eligible customer", "MARKETING", "marketing",
    "Here is an exclusive {{discount_value}} savings on your cart",
    "Special incentive to complete your purchase today.",
    "A Special Voucher to Finalize Your Purchase",
    `<p>We would love to welcome your custom project to life. Use this promotional voucher at checkout to claim an instant savings:</p>
<div style="text-align:center;background:#FFF7ED;border:2px dashed #EA580C;padding:20px;border-radius:10px;margin:20px 0;">
<h2 style="color:#EA580C;margin:0 0 10px;">{{discount_value}} OFF</h2>
<p style="font-size:20px;font-weight:bold;letter-spacing:2px;background:#FFF;display:inline-block;padding:6px 16px;border-radius:4px;">{{voucher_code}}</p>
<p style="font-size:13px;color:#78350F;margin:8px 0 0;">Valid until {{voucher_expiry_date}}</p>
</div>`,
    "Apply Voucher & Checkout", "{{website_url}}/#/checkout?coupon={{voucher_code}}", ["customer_first_name", "discount_value", "voucher_code", "voucher_expiry_date"]);

  add("EM-020", "B", "Shopping cart price changed", "Product price updated", "MARKETING", "customer_service",
    "Price update for items in your cart",
    "An item in your cart has updated pricing.",
    "Cart Price Update Notice",
    `<p>We are notifying you that the price for <strong>{{product_name}}</strong> in your shopping cart has changed from {{currency}} {{previous_price}} to <strong>{{currency}} {{current_price}}</strong>.</p>`,
    "View Updated Cart", "{{website_url}}/#/OrderCart", ["customer_first_name", "product_name", "currency", "previous_price", "current_price"]);

  add("EM-021", "B", "Cart product back in stock", "Inventory replenished", "TRANSACTIONAL", "orders",
    "Good news: {{product_name}} in your cart is back in stock!",
    "Fresh inventory is now available to fulfill your order.",
    "Your Selected Product Is Available",
    `<p>A previously out-of-stock item in your cart (<strong>{{product_name}}</strong>) is now replenished at our factory showroom.</p>`,
    "Checkout Now", "{{website_url}}/#/OrderCart", ["customer_first_name", "product_name"]);

  add("EM-022", "B", "Wishlist price dropped", "Price reduction detected", "MARKETING", "marketing",
    "Price Drop Alert: An item on your wishlist is now on sale!",
    "Save on your favorite architectural pieces.",
    "Wishlist Price Reduction",
    `<div style="text-align:center;padding:25px;background:#FFF7ED;border-radius:8px;margin:15px 0;">
<h3 style="margin-top:0;">{{product_name}}</h3>
<p style="color:#777;text-decoration:line-through;">{{currency}} {{previous_price}}</p>
<p style="font-size:26px;font-weight:bold;color:#EA580C;margin:5px 0;">{{currency}} {{current_price}}</p>
<p style="color:#047857;font-weight:600;">You save {{currency}} {{saving_amount}}</p>
</div>`,
    "View Wishlist Item", "{{website_url}}/#/products/{{product_id}}", ["customer_first_name", "product_name", "currency", "previous_price", "current_price", "saving_amount", "product_id"]);

  add("EM-023", "B", "Wishlist product back in stock", "Inventory replenished", "TRANSACTIONAL", "marketing",
    "{{product_name}} from your wishlist is back in stock",
    "Order before inventory is spoken for.",
    "Wishlist Restock Alert",
    `<p>Your saved favorite, <strong>{{product_name}}</strong>, has arrived back in our showroom inventory.</p>`,
    "Order Item", "{{website_url}}/#/products/{{product_id}}", ["customer_first_name", "product_name", "product_id"]);

  add("EM-024", "B", "Wishlist product on sale", "Promotion activated", "MARKETING", "marketing",
    "Special Promotion: {{product_name}} on your wishlist is now discounted",
    "Limited-time discount on your saved items.",
    "Wishlist Item On Sale",
    `<p>Great news! A special promotion is now active for <strong>{{product_name}}</strong>.</p>`,
    "Shop the Sale", "{{website_url}}/#/deals", ["customer_first_name", "product_name"]);

  add("EM-025", "B", "Saved cart reminder", "Scheduled reminder", "MARKETING", "marketing",
    "Your saved project cart is waiting",
    "Pick up right where you left off.",
    "Saved Project Cart Reminder",
    `<p>Your saved cart with reference <strong>{{cart_reference}}</strong> is ready for review.</p>`,
    "Retrieve Saved Cart", "{{website_url}}/#/OrderCart", ["customer_first_name", "cart_reference"]);

  // --- Category C: Order Management (EM-026 to EM-045) ---
  add("EM-026", "C", "Order received", "Order submitted", "TRANSACTIONAL", "orders",
    "We have received your order — {{order_number}}",
    "Thank you! Your order is being logged into our production queue.",
    "Order Received",
    `<p>Thank you for choosing {{brand_name}}. We have received your order <strong>#{{order_number}}</strong> and our dispatch team is reviewing fabrication requirements.</p>
<table width="100%" cellpadding="10" style="background:#F8FAFC;border-radius:8px;margin:15px 0;">
<tr><td>Order Number</td><td align="right"><strong>{{order_number}}</strong></td></tr>
<tr><td>Order Date</td><td align="right">{{order_date}}</td></tr>
<tr><td>Payment Method</td><td align="right">{{payment_method}}</td></tr>
<tr><td>Total Amount</td><td align="right"><strong>{{currency}} {{order_total}}</strong></td></tr>
</table>
<p>We will email you as soon as your order moves to fabrication and packing.</p>`,
    "View Order Status", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "order_date", "payment_method", "currency", "order_total"]);

  add("EM-027", "C", "Order confirmation", "Order accepted", "TRANSACTIONAL", "orders",
    "Order {{order_number}} confirmed",
    "Your order is verified and scheduled for fulfillment.",
    "Order Confirmed & Scheduled",
    `<p>Thank you for shopping with {{brand_name}}. Your order has been successfully confirmed and scheduled.</p>
<table width="100%" cellpadding="10" style="background:#F8FAFC;border-radius:8px;margin:15px 0;">
<tr><td>Order Number</td><td align="right"><strong>{{order_number}}</strong></td></tr>
<tr><td>Order Date</td><td align="right">{{order_date}}</td></tr>
<tr><td>Payment Method</td><td align="right">{{payment_method}}</td></tr>
<tr><td>Status</td><td align="right"><span style="color:#047857;font-weight:bold;">CONFIRMED</span></td></tr>
</table>
<h3 style="margin-top:20px;border-bottom:1px solid #E2E8F0;padding-bottom:6px;">Your Order Items</h3>
{{order_items_table_html}}
<h3 style="margin-top:20px;border-bottom:1px solid #E2E8F0;padding-bottom:6px;">Financial Summary</h3>
{{order_financial_summary_html}}
<div style="background:#F1F5F9;padding:15px;border-radius:8px;margin-top:20px;">
<p style="margin:0 0 6px;"><strong>Delivery Address:</strong> {{delivery_address}}</p>
<p style="margin:0;"><strong>Estimated Delivery:</strong> {{estimated_delivery}}</p>
</div>`,
    "View Order Details", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "order_date", "payment_method", "order_items_table_html", "order_financial_summary_html", "delivery_address", "estimated_delivery"]);

  add("EM-028", "C", "Order processing", "Processing started", "TRANSACTIONAL", "orders",
    "Your order {{order_number}} is now in processing",
    "Precision cutting and joinery fabrication have commenced.",
    "Fabrication & Processing In Progress",
    `<p>Our workshop technicians have commenced work on order <strong>{{order_number}}</strong>. Each profile is precision cut, powder-coated, and quality-inspected to ISO standards.</p>`,
    "Track Progress", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-029", "C", "Order packed", "Packing completed", "TRANSACTIONAL", "orders",
    "Order {{order_number}} is packed and ready",
    "Protective wrapping and hardware verification complete.",
    "Packing Complete",
    `<p>Your order has completed quality inspection, padded protective wrapping, and crate crating ready for transport.</p>`,
    "View Logistics Status", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-030", "C", "Order ready for dispatch", "Dispatch preparation completed", "TRANSACTIONAL", "delivery",
    "Order {{order_number}} is staged for dispatch",
    "Awaiting scheduled freight pickup.",
    "Staged for Vehicle Dispatch",
    `<p>Your items are staged at our central logistics dock awaiting courier loading.</p>`,
    "Track Dispatch", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-031", "C", "Order dispatched", "Shipment created", "TRANSACTIONAL", "delivery",
    "Your order {{order_number}} is on its way!",
    "Courier collected parcel. Live tracking active.",
    "Order Dispatched",
    `<p>Great news! Your order has been dispatched and is currently on its way to you.</p>
<div style="background:#EFF6FF;padding:20px;border-radius:8px;margin:15px 0;border-left:4px solid #3B82F6;">
<p style="margin:4px 0;"><strong>Courier:</strong> {{courier_name}}</p>
<p style="margin:4px 0;"><strong>Tracking Number:</strong> {{tracking_number}}</p>
<p style="margin:4px 0;"><strong>Estimated Delivery:</strong> {{estimated_delivery}}</p>
</div>
{{shipping_timeline_html}}`,
    "Track Shipment", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "courier_name", "tracking_number", "estimated_delivery", "shipping_timeline_html"]);

  add("EM-032", "C", "Order partially dispatched", "Partial fulfilment", "TRANSACTIONAL", "delivery",
    "Part of your order {{order_number}} has shipped",
    "Partial shipment dispatched; balance in fabrication.",
    "Partial Shipment Update",
    `<p>To minimize your waiting time, we have dispatched the completed items from your order first. The remaining architectural units will follow shortly.</p>`,
    "Track Partial Consignment", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-033", "C", "Order delayed", "Delay recorded", "OPERATIONAL", "customer_service",
    "Update regarding order {{order_number}} schedule",
    "Important status notification regarding revised delivery timeline.",
    "Schedule Adjustment Notice",
    `<p>We are writing to inform you of a brief delay regarding order <strong>{{order_number}}</strong> due to {{delay_reason}}. Our revised delivery estimate is <strong>{{revised_delivery_date}}</strong>.</p>`,
    "Review Schedule", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "delay_reason", "revised_delivery_date"]);

  add("EM-034", "C", "Order modification confirmation", "Order updated", "TRANSACTIONAL", "orders",
    "Order {{order_number}} has been modified",
    "Confirmation of requested adjustments to your items or address.",
    "Order Changes Confirmed",
    `<p>Your order modifications have been logged and verified by our customer care team.</p>`,
    "View Updated Order", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-035", "C", "Order cancellation requested", "Customer requests cancellation", "TRANSACTIONAL", "orders",
    "Cancellation request received for order {{order_number}}",
    "Our team is reviewing your cancellation request.",
    "Cancellation Request Received",
    `<p>We have received your cancellation request for order <strong>{{order_number}}</strong>. Our logistics and fabrication leads are reviewing progress to finalize your cancellation.</p>`,
    "View Cancellation Status", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-036", "C", "Order cancellation approved", "Request approved", "TRANSACTIONAL", "orders",
    "Your cancellation for order {{order_number}} was approved",
    "Cancellation processed; refund or credit being initiated.",
    "Cancellation Approved",
    `<p>Your cancellation request for order <strong>{{order_number}}</strong> has been approved. A refund of <strong>{{currency}} {{refund_amount}}</strong> will be processed to your original payment method.</p>`,
    "View Account Details", "{{website_url}}/#/profile", ["customer_first_name", "order_number", "currency", "refund_amount"]);

  add("EM-037", "C", "Order cancellation rejected", "Request rejected", "OPERATIONAL", "orders",
    "Update regarding your cancellation request for order {{order_number}}",
    "Custom fabrication status details.",
    "Cancellation Request Update",
    `<p>Because custom precision fabrication of order <strong>{{order_number}}</strong> is already underway, standard cancellation cannot be accommodated. Please contact your account representative for alternative adjustments.</p>`,
    "Connect With Representative", "{{website_url}}/#/contact", ["customer_first_name", "order_number"]);

  add("EM-038", "C", "Order successfully cancelled", "Cancellation completed", "TRANSACTIONAL", "orders",
    "Order {{order_number}} is now cancelled",
    "Formal confirmation of closed order.",
    "Order Cancellation Closed",
    `<p>Order <strong>{{order_number}}</strong> is officially closed. Any associated credit notes or refund references will arrive under separate email notification.</p>`,
    "Return to Store", "{{website_url}}/#/shop", ["customer_first_name", "order_number"]);

  add("EM-039", "C", "Order completed", "Order closed", "TRANSACTIONAL", "customer_service",
    "Order {{order_number}} is complete — Thank you!",
    "Handover and final documentation closed.",
    "Project & Order Complete",
    `<p>Thank you for choosing {{brand_name}} for your architectural needs. Your order <strong>{{order_number}}</strong> has been fulfilled and verified complete.</p>`,
    "Download Documents", "{{website_url}}/#/profile", ["customer_first_name", "order_number"]);

  add("EM-040", "C", "Pre-order confirmation", "Pre-order placed", "TRANSACTIONAL", "orders",
    "Pre-order confirmed: {{product_name}}",
    "Your pre-order reservation is secured.",
    "Pre-Order Secured",
    `<p>Your pre-order reservation for <strong>{{product_name}}</strong> has been confirmed. Batch allocation reference: <strong>{{batch_reference}}</strong>.</p>`,
    "View Pre-Order", "{{website_url}}/#/track-order", ["customer_first_name", "product_name", "batch_reference"]);

  add("EM-041", "C", "Pre-order availability update", "Product available", "TRANSACTIONAL", "orders",
    "Your pre-ordered {{product_name}} is ready for fulfillment",
    "The new production batch has arrived.",
    "Pre-Order Ready For Shipping",
    `<p>Your reserved piece, <strong>{{product_name}}</strong>, has completed fabrication ahead of schedule!</p>`,
    "Confirm Delivery Slot", "{{website_url}}/#/track-order", ["customer_first_name", "product_name"]);

  add("EM-042", "C", "Backorder confirmation", "Backorder accepted", "TRANSACTIONAL", "orders",
    "Backorder registered: {{product_name}}",
    "Production prioritized for your backordered item.",
    "Backorder Queued",
    `<p>We have placed <strong>{{product_name}}</strong> on priority backorder status. Target dispatch window: <strong>{{target_dispatch_window}}</strong>.</p>`,
    "View Status", "{{website_url}}/#/track-order", ["customer_first_name", "product_name", "target_dispatch_window"]);

  add("EM-043", "C", "Product substitution request", "Product unavailable", "OPERATIONAL", "orders",
    "Recommended alternative for item in order {{order_number}}",
    "Review proposed equivalent architectural finish.",
    "Alternative Finish Option",
    `<p>Due to material grade availability, we recommend the following premium alternative for your project: <strong>{{proposed_alternative}}</strong>.</p>`,
    "Review & Approve Option", "{{website_url}}/#/contact", ["customer_first_name", "order_number", "proposed_alternative"]);

  add("EM-044", "C", "Repeat order confirmation", "Reorder placed", "TRANSACTIONAL", "orders",
    "Repeat order {{order_number}} placed successfully",
    "Reorder based on previous project specifications.",
    "Repeat Order Confirmed",
    `<p>Your reorder matching previous profile specifications has been logged under <strong>{{order_number}}</strong>.</p>`,
    "Track Repeat Order", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-045", "C", "Custom order confirmation", "Custom order accepted", "TRANSACTIONAL", "sales",
    "Custom Architectural Order Confirmed — {{order_number}}",
    "CAD schematics and engineering specifications locked.",
    "Custom Project Confirmed",
    `<p>Our architectural drafting team has validated your custom shop drawings for order <strong>{{order_number}}</strong>. Production tolerances and glass specifications have been scheduled.</p>`,
    "View Shop Drawings", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  // --- Category D: Payment and Financial Transactions (EM-046 to EM-065) ---
  add("EM-046", "D", "Payment successful", "Payment received", "TRANSACTIONAL", "payments",
    "Payment received — {{order_number}}",
    "Your payment was processed successfully.",
    "Payment Successful",
    `<div style="background:#ECFDF5;padding:20px;border-radius:8px;text-align:center;color:#065F46;margin:15px 0;">
<h2 style="margin:0 0 8px;color:#065F46;">Payment Successful</h2>
<p style="font-size:32px;font-weight:bold;margin:0;">{{currency}} {{payment_amount}}</p>
</div>
<p>We have successfully received your payment for order <strong>{{order_number}}</strong>.</p>
<table width="100%" cellpadding="8" style="background:#F8FAFC;border-radius:6px;margin:15px 0;">
<tr><td style="color:#64748B;">Transaction ID</td><td><strong>{{transaction_id}}</strong></td></tr>
<tr><td style="color:#64748B;">Payment Date</td><td><strong>{{payment_date}}</strong></td></tr>
<tr><td style="color:#64748B;">Payment Method</td><td><strong>{{payment_method}}</strong></td></tr>
</table>
<p>Your official tax invoice and receipt are available inside your customer portal.</p>`,
    "Download Receipt", "{{website_url}}/#/profile", ["customer_first_name", "order_number", "currency", "payment_amount", "transaction_id", "payment_date", "payment_method"]);

  add("EM-047", "D", "Payment failed", "Payment declined", "OPERATIONAL", "payments",
    "Urgent: Payment uncompleted for order {{order_number}}",
    "We were unable to process your payment.",
    "Payment Attempt Unsuccessful",
    `<p>We were unable to process payment for order <strong>{{order_number}}</strong> with your selected provider (Reason: <em>{{failure_reason}}</em>).</p>
<p>Your reserved items remain held for another 24 hours. Please click below to select an alternative payment method.</p>`,
    "Retry Payment", "{{website_url}}/#/checkout?order={{order_number}}", ["customer_first_name", "order_number", "failure_reason"]);

  add("EM-048", "D", "Payment pending", "Awaiting verification", "TRANSACTIONAL", "payments",
    "Payment pending verification — {{order_number}}",
    "Awaiting bank slip confirmation or clearing.",
    "Payment Pending Verification",
    `<p>We have noted your payment reference for order <strong>{{order_number}}</strong>. Our accounts desk will verify clearing within standard banking hours.</p>`,
    "Check Payment Status", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-049", "D", "Payment verification required", "Security check", "SECURITY", "payments",
    "Action Required: Verify payment authorization for order {{order_number}}",
    "Please provide bank deposit slip or transaction reference.",
    "Payment Verification Required",
    `<p>To finalize clearing for order <strong>{{order_number}}</strong>, please upload your bank receipt slip or enter the transaction reference.</p>`,
    "Upload Payment Slip", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-050", "D", "Payment receipt", "Receipt generated", "TRANSACTIONAL", "payments",
    "Your official receipt for payment — {{receipt_number}}",
    "Formal receipt for your records.",
    "Payment Receipt {{receipt_number}}",
    `<p>Here is your official receipt for payment of <strong>{{currency}} {{payment_amount}}</strong> applied to order <strong>{{order_number}}</strong>.</p>`,
    "Download PDF Receipt", "{{website_url}}/#/profile", ["customer_first_name", "receipt_number", "currency", "payment_amount", "order_number"]);

  add("EM-051", "D", "Tax invoice", "Invoice generated", "TRANSACTIONAL", "payments",
    "Tax Invoice {{invoice_number}} — {{brand_name}}",
    "Official VAT / SVAT tax invoice for your commercial accounting.",
    "Tax Invoice {{invoice_number}}",
    `<p>Please find details of your official tax invoice <strong>#{{invoice_number}}</strong>. This document serves as your tax credit certificate.</p>`,
    "View Tax Invoice", "{{website_url}}/#/profile", ["customer_first_name", "invoice_number"]);

  add("EM-052", "D", "Pro forma invoice", "Quotation approved", "TRANSACTIONAL", "quotations",
    "Pro Forma Invoice {{proforma_number}}",
    "Pro forma billing document for project procurement.",
    "Pro Forma Invoice",
    `<p>Your pro forma invoice <strong>{{proforma_number}}</strong> for total <strong>{{currency}} {{invoice_total}}</strong> is ready for commercial sign-off.</p>`,
    "Download Pro Forma", "{{website_url}}/#/profile", ["customer_first_name", "proforma_number", "currency", "invoice_total"]);

  add("EM-053", "D", "Payment reminder", "Payment overdue", "OPERATIONAL", "payments",
    "Reminder: Outstanding balance for order {{order_number}}",
    "A friendly notice regarding payment due.",
    "Outstanding Payment Reminder",
    `<p>This is a friendly reminder that an outstanding amount of <strong>{{currency}} {{balance_due}}</strong> remains pending for order <strong>{{order_number}}</strong>.</p>`,
    "Settle Balance", "{{website_url}}/#/checkout?order={{order_number}}", ["customer_first_name", "currency", "balance_due", "order_number"]);

  add("EM-054", "D", "Outstanding balance reminder", "Corporate milestone due", "OPERATIONAL", "payments",
    "Project milestone payment reminder: {{project_name}}",
    "Second stage milestone billing.",
    "Milestone Balance Due",
    `<p>Fabrication milestone 2 for project <strong>{{project_name}}</strong> has reached completion. Please clear the pending milestone balance of <strong>{{currency}} {{balance_amount}}</strong>.</p>`,
    "Review Billing", "{{website_url}}/#/profile", ["customer_first_name", "project_name", "currency", "balance_amount"]);

  add("EM-055", "D", "Advance payment received", "Advance received", "TRANSACTIONAL", "payments",
    "Advance payment confirmed — {{order_number}}",
    "Workshop fabrication kickoff authorized.",
    "Advance Payment Acknowledged",
    `<p>We confirm receipt of your 50% mobilization advance of <strong>{{currency}} {{advance_amount}}</strong>. Raw aluminium extrusion and tempered glass orders are released.</p>`,
    "View Project Schedule", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "currency", "advance_amount"]);

  add("EM-056", "D", "Final payment received", "Final payment complete", "TRANSACTIONAL", "payments",
    "Final payment received — {{order_number}}",
    "Account fully settled. Handover warranty unlocked.",
    "Final Payment Cleared",
    `<p>We have received your final balance payment of <strong>{{currency}} {{final_amount}}</strong>. Your structural warranty certificates are now active.</p>`,
    "View Warranty Certificates", "{{website_url}}/#/profile", ["customer_first_name", "order_number", "currency", "final_amount"]);

  add("EM-057", "D", "Installment payment confirmation", "Installment cleared", "TRANSACTIONAL", "payments",
    "Installment #{{installment_number}} confirmed",
    "Monthly installment successfully credited.",
    "Installment Cleared",
    `<p>Your installment #{{installment_number}} of <strong>{{currency}} {{installment_amount}}</strong> has been successfully credited.</p>`,
    "View Payment Schedule", "{{website_url}}/#/profile", ["customer_first_name", "installment_number", "currency", "installment_amount"]);

  add("EM-058", "D", "Upcoming installment reminder", "Due in 3 days", "OPERATIONAL", "payments",
    "Upcoming installment due on {{due_date}}",
    "Gentle reminder of scheduled automatic deduction or bank transfer.",
    "Installment Due Notice",
    `<p>Your upcoming installment #{{installment_number}} of <strong>{{currency}} {{installment_amount}}</strong> is due on <strong>{{due_date}}</strong>.</p>`,
    "Manage Payment Details", "{{website_url}}/#/profile", ["customer_first_name", "installment_number", "currency", "installment_amount", "due_date"]);

  add("EM-059", "D", "Overdue installment notification", "Grace period active", "OPERATIONAL", "payments",
    "Overdue installment alert: Action required",
    "Your installment is past its due date.",
    "Installment Past Due",
    `<p>Installment #{{installment_number}} is past its scheduled due date. Please arrange settlement to avoid service hold on site installations.</p>`,
    "Pay Overdue Balance", "{{website_url}}/#/profile", ["customer_first_name", "installment_number"]);

  add("EM-060", "D", "Payment method updated", "Card or bank updated", "SECURITY", "payments",
    "Payment preferences updated",
    "Confirmation of saved payment details update.",
    "Payment Method Updated",
    `<p>Your primary billing method ending in <strong>{{last4}}</strong> has been updated in your secure wallet.</p>`,
    "Manage Wallet", "{{website_url}}/#/profile", ["customer_first_name", "last4"]);

  add("EM-061", "D", "Bank transfer instructions", "BACS / Direct transfer", "TRANSACTIONAL", "payments",
    "Direct bank transfer instructions for order {{order_number}}",
    "Bank coordinates and payment reference.",
    "Bank Transfer Payment Instructions",
    `<p>Please execute direct transfer to our corporate account:</p>
<table width="100%" cellpadding="8" style="background:#F8FAFC;border-radius:6px;margin:15px 0;">
<tr><td style="color:#64748B;">Bank Name</td><td><strong>Commercial Bank of Ceylon</strong></td></tr>
<tr><td style="color:#64748B;">Account Name</td><td><strong>Innovista Fabriconix (Pvt) Ltd</strong></td></tr>
<tr><td style="color:#64748B;">Account Number</td><td><strong>1000 2938 4920</strong></td></tr>
<tr><td style="color:#64748B;">Branch</td><td><strong>Boralesgamuwa Corporate Branch</strong></td></tr>
<tr><td style="color:#64748B;">Payment Reference</td><td><strong style="color:#0e4b5d;">{{order_number}}</strong></td></tr>
</table>`,
    "Upload Deposit Slip", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-062", "D", "Cash-on-delivery confirmation", "COD order confirmed", "TRANSACTIONAL", "payments",
    "Cash on delivery confirmed for order {{order_number}}",
    "Please prepare exact change at delivery.",
    "Cash on Delivery Scheduled",
    `<p>Your order will be settled upon physical handover at your site. Please ensure exact payment of <strong>{{currency}} {{order_total}}</strong> is ready for our logistics driver.</p>`,
    "View Handover Schedule", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "currency", "order_total"]);

  add("EM-063", "D", "Credit note issued", "Credit note generated", "TRANSACTIONAL", "payments",
    "Credit Note {{credit_note_number}} issued",
    "Commercial credit applied to your balance.",
    "Credit Note Issued",
    `<p>Credit note <strong>{{credit_note_number}}</strong> for value <strong>{{currency}} {{credit_amount}}</strong> has been credited to your corporate balance.</p>`,
    "View Account Balance", "{{website_url}}/#/profile", ["customer_first_name", "credit_note_number", "currency", "credit_amount"]);

  add("EM-064", "D", "Debit note issued", "Debit adjustment", "TRANSACTIONAL", "payments",
    "Debit Note {{debit_note_number}} issued",
    "Adjustment record for additional scope.",
    "Debit Note Issued",
    `<p>Debit note <strong>{{debit_note_number}}</strong> for value <strong>{{currency}} {{debit_amount}}</strong> has been issued for approved site variation works.</p>`,
    "View Variation Bill", "{{website_url}}/#/profile", ["customer_first_name", "debit_note_number", "currency", "debit_amount"]);

  add("EM-065", "D", "Payment reconciliation completed", "Periodic audit", "TRANSACTIONAL", "payments",
    "Statement reconciliation complete: All accounts clear",
    "Quarterly audit confirmed zero balance discrepancies.",
    "Reconciliation Complete",
    `<p>Your periodic commercial reconciliation has been audited. All ledger entries are matched and confirmed in balance.</p>`,
    "Download Statement", "{{website_url}}/#/profile", ["customer_first_name"]);

  // --- Category E: Shipping and Delivery (EM-066 to EM-085) ---
  add("EM-066", "E", "Shipment tracking details", "Tracking assigned", "TRANSACTIONAL", "delivery",
    "Tracking details for shipment {{tracking_number}}",
    "Follow your freight delivery in real time.",
    "Shipment Tracking Details",
    `<p>Your delivery has departed our warehouse. Waybill tracking code: <strong>{{tracking_number}}</strong> via {{courier_name}}.</p>`,
    "Open Live Map", "{{website_url}}/#/track-order", ["customer_first_name", "tracking_number", "courier_name"]);

  add("EM-067", "E", "Shipment collected by courier", "Courier pickup", "TRANSACTIONAL", "delivery",
    "Consignment collected by courier",
    "Transit handover completed.",
    "Collected by Carrier",
    `<p>The logistics carrier has collected your packages from our dispatch hub.</p>`,
    "Track Route", "{{website_url}}/#/track-order", ["customer_first_name"]);

  add("EM-068", "E", "Shipment in transit", "In transit", "TRANSACTIONAL", "delivery",
    "Your shipment is in transit",
    "En route between regional distribution hubs.",
    "In Transit",
    `<p>Your consignment is making steady progress toward your designated regional hub.</p>`,
    "View Progress", "{{website_url}}/#/track-order", ["customer_first_name"]);

  add("EM-069", "E", "Shipment arrived at delivery facility", "Facility arrival", "TRANSACTIONAL", "delivery",
    "Shipment arrived at your local distribution centre",
    "Sorting scheduled for final-mile delivery.",
    "Arrived at Local Facility",
    `<p>Your order has reached the local delivery station in <strong>{{destination_city}}</strong> and will be loaded onto local routes shortly.</p>`,
    "View Station Update", "{{website_url}}/#/track-order", ["customer_first_name", "destination_city"]);

  add("EM-070", "E", "Out for delivery", "Out for delivery", "TRANSACTIONAL", "delivery",
    "Out for delivery today — Order {{order_number}}",
    "Our driver is delivering your shipment today.",
    "Out for Delivery Today",
    `<div style="background:#EFF6FF;padding:20px;border-radius:8px;margin:15px 0;">
<p style="margin:0 0 6px;"><strong>Delivery Window:</strong> {{delivery_window}}</p>
<p style="margin:0;"><strong>Driver Contact:</strong> {{driver_phone}}</p>
</div>
<p>Please ensure someone is available at <strong>{{delivery_address}}</strong> to inspect and sign the goods receipt.</p>`,
    "Track Driver", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number", "delivery_window", "driver_phone", "delivery_address"]);

  add("EM-071", "E", "Delivery scheduled", "Schedule confirmed", "TRANSACTIONAL", "delivery",
    "Delivery appointment scheduled for {{scheduled_date}}",
    "Confirmed date and time slot for delivery.",
    "Delivery Scheduled",
    `<p>Your delivery has been locked in for <strong>{{scheduled_date}}</strong> between <strong>{{scheduled_time_slot}}</strong>.</p>`,
    "Modify Schedule", "{{website_url}}/#/track-order", ["customer_first_name", "scheduled_date", "scheduled_time_slot"]);

  add("EM-072", "E", "Delivery rescheduled", "Schedule updated", "TRANSACTIONAL", "delivery",
    "Your delivery has been rescheduled to {{new_date}}",
    "Revised delivery appointment confirmation.",
    "Delivery Rescheduled",
    `<p>As requested, your delivery appointment has been updated to <strong>{{new_date}} ({{new_time_slot}})</strong>.</p>`,
    "Confirm New Slot", "{{website_url}}/#/track-order", ["customer_first_name", "new_date", "new_time_slot"]);

  add("EM-073", "E", "Delivery successful", "Delivered", "TRANSACTIONAL", "customer_service",
    "Your order {{order_number}} has been delivered!",
    "Thank you for shopping with Innovista Fabriconix.",
    "Successfully Delivered",
    `<div style="background:#ECFDF5;padding:20px;border-radius:8px;text-align:center;color:#065F46;margin:15px 0;">
<h2 style="margin:0 0 6px;color:#065F46;">Successfully Delivered</h2>
<p style="margin:0;">{{delivery_date}} at {{delivery_time}}</p>
</div>
<p>We hope you are delighted with your architectural fittings and furniture! Your warranty certificates and invoices are accessible in your portal.</p>`,
    "Review Your Purchase", "{{website_url}}/#/products", ["customer_first_name", "order_number", "delivery_date", "delivery_time"]);

  add("EM-074", "E", "Delivery unsuccessful", "Customer unavailable", "OPERATIONAL", "delivery",
    "We missed you: Delivery attempt for order {{order_number}}",
    "Driver was unable to complete handover.",
    "Delivery Attempt Unsuccessful",
    `<p>Our delivery team attempted delivery today at <strong>{{attempt_time}}</strong> but was unable to reach anyone at the address.</p>
<p>Please select a convenient re-delivery date below.</p>`,
    "Reschedule Delivery", "{{website_url}}/#/track-order", ["customer_first_name", "order_number", "attempt_time"]);

  add("EM-075", "E", "Delivery address confirmation required", "Address ambiguous", "OPERATIONAL", "delivery",
    "Action Required: Confirm your delivery coordinates",
    "Please verify GPS coordinates or landmarks.",
    "Confirm Delivery Location",
    `<p>To ensure our heavy transport vehicle can safely access your site, please confirm nearest landmark or site gate clearance for <strong>{{delivery_address}}</strong>.</p>`,
    "Verify Address", "{{website_url}}/#/profile", ["customer_first_name", "delivery_address"]);

  add("EM-076", "E", "Delivery delayed", "Road or weather delay", "OPERATIONAL", "delivery",
    "Transit alert: Weather/road delay for order {{order_number}}",
    "Temporary transit hold update.",
    "Transit Delay Advisory",
    `<p>Due to adverse regional weather or traffic restrictions, your delivery has been rescheduled to <strong>{{revised_date}}</strong>.</p>`,
    "View Live Logistics", "{{website_url}}/#/track-order", ["customer_first_name", "order_number", "revised_date"]);

  add("EM-077", "E", "Delivery postponed", "Customer request", "OPERATIONAL", "delivery",
    "Delivery postponed as requested",
    "Your consignment is safely held in our climate-controlled warehouse.",
    "Delivery Postponement Confirmed",
    `<p>Per your instruction, we have placed a temporary hold on shipment <strong>{{order_number}}</strong>. Contact us when your site is ready for handover.</p>`,
    "Release Shipment", "{{website_url}}/#/contact", ["customer_first_name", "order_number"]);

  add("EM-078", "E", "Partial delivery completed", "Part delivered", "TRANSACTIONAL", "delivery",
    "Delivery update: Batch 1 of order {{order_number}} delivered",
    "First tranche handed over on site.",
    "Partial Delivery Handover",
    `<p>Batch 1 of order <strong>{{order_number}}</strong> has been accepted on site. Remaining custom items are on track for handover on <strong>{{next_batch_date}}</strong>.</p>`,
    "View Remaining Items", "{{website_url}}/#/track-order", ["customer_first_name", "order_number", "next_batch_date"]);

  add("EM-079", "E", "Ready for collection", "Self pickup ready", "TRANSACTIONAL", "delivery",
    "Your order is ready for showroom collection — {{order_number}}",
    "Pick up your items at our Boralesgamuwa central hub.",
    "Ready for Showroom Collection",
    `<p>Your order is packed and ready for pickup at our central showroom:</p>
<div style="background:#F8FAFC;padding:15px;border-radius:8px;margin:15px 0;">
<p style="margin:0 0 6px;"><strong>Collection Point:</strong> Innovista Fabriconix Showroom, Boralesgamuwa</p>
<p style="margin:0;"><strong>Hours:</strong> Mon-Sat 8:30 AM - 6:00 PM (Bring reference {{order_number}})</p>
</div>`,
    "Show Collection Pass", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "order_number"]);

  add("EM-080", "E", "Collection reminder", "Pending pickup", "OPERATIONAL", "delivery",
    "Reminder: Order {{order_number}} is waiting for pickup",
    "Items held for 7 business days.",
    "Showroom Pickup Reminder",
    `<p>This is a friendly reminder that your order is safely staged for collection.</p>`,
    "Get Directions", "{{website_url}}/#/contact", ["customer_first_name", "order_number"]);

  add("EM-081", "E", "Collection completed", "Pickup completed", "TRANSACTIONAL", "customer_service",
    "Thank you for collecting your order — {{order_number}}",
    "Showroom collection signed and complete.",
    "Collection Acknowledged",
    `<p>We confirm that order <strong>{{order_number}}</strong> was collected on <strong>{{collection_date}}</strong>.</p>`,
    "View Account", "{{website_url}}/#/profile", ["customer_first_name", "order_number", "collection_date"]);

  add("EM-082", "E", "Delivery feedback request", "Post-delivery review", "MARKETING", "customer_service",
    "How was your delivery experience with {{brand_name}}?",
    "Your feedback helps us continuously elevate our service standards.",
    "Share Your Delivery Feedback",
    `<p>Our logistics drivers and installation technicians pride themselves on white-glove service. How did we do delivering order <strong>{{order_number}}</strong>?</p>`,
    "Rate Your Delivery", "{{website_url}}/#/contact", ["customer_first_name", "order_number"]);

  add("EM-083", "E", "Proof of delivery", "Signature captured", "TRANSACTIONAL", "delivery",
    "Proof of Delivery (POD) for order {{order_number}}",
    "Digital receipt and signature acknowledgement.",
    "Proof of Delivery Confirmed",
    `<p>Your shipment was received and signed for by <strong>{{received_by}}</strong> on <strong>{{delivery_date}}</strong>.</p>`,
    "Download Signed POD", "{{website_url}}/#/profile", ["customer_first_name", "order_number", "received_by", "delivery_date"]);

  add("EM-084", "E", "Shipping fee adjustment", "Freight variation", "TRANSACTIONAL", "delivery",
    "Shipping fee adjustment for order {{order_number}}",
    "Adjustment based on specialized crane / high-elevation delivery.",
    "Shipping Fee Adjustment",
    `<p>A revised freight calculation has been issued for specialized access requirements for order <strong>{{order_number}}</strong>.</p>`,
    "Review Adjustment", "{{website_url}}/#/profile", ["customer_first_name", "order_number"]);

  add("EM-085", "E", "Free delivery benefit confirmed", "Free shipping tier", "TRANSACTIONAL", "marketing",
    "Free delivery unlocked on your order!",
    "Complimentary delivery applied to your order.",
    "Free Delivery Confirmed",
    `<p>Congratulations! Your order qualified for our complimentary white-glove site delivery promotion.</p>`,
    "View Order Summary", "{{website_url}}/#/track-order", ["customer_first_name"]);

  // --- Category F: Returns, Exchanges and Refunds (EM-086 to EM-103) ---
  add("EM-086", "F", "Return request received", "RMA submitted", "TRANSACTIONAL", "customer_service",
    "Return request received — RMA #{{rma_number}}",
    "We have received your return request and are reviewing it.",
    "Return Request Received",
    `<p>We have logged your return request <strong>#{{rma_number}}</strong> for order <strong>{{order_number}}</strong>. Our quality team will assess return eligibility within 24 hours.</p>`,
    "View Return Status", "{{website_url}}/#/profile", ["customer_first_name", "rma_number", "order_number"]);

  add("EM-087", "F", "Return request approved", "RMA approved", "TRANSACTIONAL", "customer_service",
    "Return approved: Instructions for RMA #{{rma_number}}",
    "Package your return using the enclosed instructions.",
    "Return Approved",
    `<p>Your return request has been approved. A return pickup has been scheduled, or you may drop off the packaged product at our central hub.</p>`,
    "Print Return Label", "{{website_url}}/#/profile", ["customer_first_name", "rma_number"]);

  add("EM-088", "F", "Return request rejected", "RMA declined", "OPERATIONAL", "customer_service",
    "Update on your return request for RMA #{{rma_number}}",
    "Return criteria explanation.",
    "Return Request Update",
    `<p>Following review against our architectural return policy, request <strong>{{rma_number}}</strong> could not be approved due to: <em>{{rejection_reason}}</em>.</p>`,
    "Contact Customer Care", "{{website_url}}/#/contact", ["customer_first_name", "rma_number", "rejection_reason"]);

  add("EM-089", "F", "Return collection scheduled", "Carrier return scheduled", "TRANSACTIONAL", "delivery",
    "Return pickup scheduled for {{collection_date}}",
    "Courier return collection appointment.",
    "Return Collection Scheduled",
    `<p>Our courier partner will arrive on <strong>{{collection_date}}</strong> between <strong>{{collection_time_slot}}</strong> to collect the return parcel.</p>`,
    "View Pickup Details", "{{website_url}}/#/profile", ["customer_first_name", "collection_date", "collection_time_slot"]);

  add("EM-090", "F", "Returned product received", "Return delivered to dock", "TRANSACTIONAL", "customer_service",
    "We have received your returned item(s)",
    "Consignment arrived at our returns inspection warehouse.",
    "Returned Item Received",
    `<p>Your return package for RMA <strong>{{rma_number}}</strong> has arrived at our Boralesgamuwa returns dock.</p>`,
    "Track Inspection", "{{website_url}}/#/profile", ["customer_first_name", "rma_number"]);

  add("EM-091", "F", "Returned product inspection", "Inspection underway", "OPERATIONAL", "warranty",
    "Inspection underway for RMA #{{rma_number}}",
    "Quality engineers evaluating returned goods.",
    "Quality Inspection Underway",
    `<p>Our quality assurance technicians are testing the returned items to complete your refund or replacement authorization.</p>`,
    "Check Inspection Status", "{{website_url}}/#/profile", ["customer_first_name", "rma_number"]);

  add("EM-092", "F", "Return successfully completed", "Return closed", "TRANSACTIONAL", "customer_service",
    "Return completed for RMA #{{rma_number}}",
    "All return steps successfully closed.",
    "Return Successfully Closed",
    `<p>Your return process is complete. Any associated credit or replacement dispatch is now underway.</p>`,
    "View History", "{{website_url}}/#/profile", ["customer_first_name", "rma_number"]);

  add("EM-093", "F", "Exchange request received", "Exchange initiated", "TRANSACTIONAL", "customer_service",
    "Exchange request logged — Exch #{{exchange_number}}",
    "We are preparing your requested replacement specification.",
    "Exchange Request Received",
    `<p>We have logged your request to exchange <strong>{{original_product}}</strong> for <strong>{{new_product}}</strong>.</p>`,
    "Track Exchange", "{{website_url}}/#/profile", ["customer_first_name", "exchange_number", "original_product", "new_product"]);

  add("EM-094", "F", "Exchange approved", "Exchange accepted", "TRANSACTIONAL", "customer_service",
    "Exchange approved — Replacement scheduled",
    "Your alternative item is allocated.",
    "Exchange Approved",
    `<p>Your exchange is approved and replacement item <strong>{{new_product}}</strong> has entered dispatch staging.</p>`,
    "View Replacement", "{{website_url}}/#/profile", ["customer_first_name", "new_product"]);

  add("EM-095", "F", "Exchange product dispatched", "Replacement shipped", "TRANSACTIONAL", "delivery",
    "Your replacement item is on its way!",
    "Tracking code for your exchange delivery.",
    "Replacement Dispatched",
    `<p>The replacement product <strong>{{new_product}}</strong> is in transit with courier tracking code <strong>{{tracking_number}}</strong>.</p>`,
    "Track Replacement", "{{website_url}}/#/track-order", ["customer_first_name", "new_product", "tracking_number"]);

  add("EM-096", "F", "Refund requested", "Refund initiated", "TRANSACTIONAL", "payments",
    "Refund request registered — {{refund_reference}}",
    "Our finance desk is processing your refund.",
    "Refund Request Registered",
    `<p>We have received your refund request for <strong>{{currency}} {{refund_amount}}</strong> relating to order <strong>{{order_number}}</strong>.</p>`,
    "View Refund Request", "{{website_url}}/#/profile", ["customer_first_name", "refund_reference", "currency", "refund_amount", "order_number"]);

  add("EM-097", "F", "Refund approved", "Finance approval", "TRANSACTIONAL", "payments",
    "Refund approved: {{currency}} {{refund_amount}}",
    "Funds authorized for bank / card credit.",
    "Refund Approved",
    `<p>Your refund of <strong>{{currency}} {{refund_amount}}</strong> has been authorized by our accounts team.</p>`,
    "View Account", "{{website_url}}/#/profile", ["customer_first_name", "currency", "refund_amount"]);

  add("EM-098", "F", "Refund processing", "Bank transmission", "TRANSACTIONAL", "payments",
    "Refund processing with your payment provider",
    "Clearing transmission initiated.",
    "Refund In Transmission",
    `<p>Your refund is being processed through the banking gateway. Typically, funds reflect within 2 to 5 business days.</p>`,
    "Track Refund", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-099", "F", "Refund successfully completed", "Refund finalized", "TRANSACTIONAL", "payments",
    "Your refund has been completed — {{refund_number}}",
    "Funds credited back to your account.",
    "Refund Successfully Completed",
    `<div style="background:#ECFDF5;padding:20px;border-radius:8px;text-align:center;color:#065F46;margin:15px 0;">
<h2 style="margin:0 0 6px;color:#065F46;">Refund Completed</h2>
<p style="font-size:28px;font-weight:bold;margin:0;">{{currency}} {{refund_amount}}</p>
</div>
<table width="100%" cellpadding="8" style="background:#F8FAFC;border-radius:6px;margin:15px 0;">
<tr><td style="color:#64748B;">Order Number</td><td><strong>{{order_number}}</strong></td></tr>
<tr><td style="color:#64748B;">Refund Reference</td><td><strong>{{refund_number}}</strong></td></tr>
<tr><td style="color:#64748B;">Refund Method</td><td><strong>{{refund_method}}</strong></td></tr>
<tr><td style="color:#64748B;">Processed Date</td><td><strong>{{refund_date}}</strong></td></tr>
</table>`,
    "View Refund Details", "{{website_url}}/#/profile", ["customer_first_name", "currency", "refund_amount", "order_number", "refund_number", "refund_method", "refund_date"]);

  add("EM-100", "F", "Partial refund confirmation", "Partial refund", "TRANSACTIONAL", "payments",
    "Partial refund confirmation — {{order_number}}",
    "Credit applied for returned / adjusted line items.",
    "Partial Refund Confirmed",
    `<p>A partial refund of <strong>{{currency}} {{partial_amount}}</strong> has been issued for order <strong>{{order_number}}</strong>.</p>`,
    "View Adjusted Bill", "{{website_url}}/#/profile", ["customer_first_name", "currency", "partial_amount", "order_number"]);

  add("EM-101", "F", "Refund rejected", "Refund denied", "OPERATIONAL", "payments",
    "Important notice regarding refund request {{refund_reference}}",
    "Refund criteria explanation.",
    "Refund Request Not Approved",
    `<p>We are unable to approve refund request <strong>{{refund_reference}}</strong> due to: <em>{{denial_reason}}</em>.</p>`,
    "Contact Finance", "{{website_url}}/#/contact", ["customer_first_name", "refund_reference", "denial_reason"]);

  add("EM-102", "F", "Store credit issued", "Credit credited", "TRANSACTIONAL", "payments",
    "Store credit added to your balance: {{currency}} {{credit_amount}}",
    "Use store credit toward any future order.",
    "Store Credit Active",
    `<p>We have credited <strong>{{currency}} {{credit_amount}}</strong> in store credit to your profile. This balance never expires and applies automatically during checkout.</p>`,
    "Redeem Store Credit", "{{website_url}}/#/shop", ["customer_first_name", "currency", "credit_amount"]);

  add("EM-103", "F", "Voucher restored following cancellation", "Voucher returned", "TRANSACTIONAL", "marketing",
    "Your promotional voucher has been restored",
    "Voucher reactivated following order cancellation.",
    "Voucher Re-Activated",
    `<p>Your promotional code <strong>{{voucher_code}}</strong> has been reactivated and is ready for use on your next order.</p>`,
    "Use Voucher", "{{website_url}}/#/shop", ["customer_first_name", "voucher_code"]);

  // --- Category G: Promotions, Vouchers and Gifts (EM-104 to EM-130) ---
  add("EM-104", "G", "Welcome discount voucher", "Registration reward", "MARKETING", "marketing",
    "Here is your welcome voucher: {{discount_value}} OFF",
    "Exclusive gift on your first architectural order.",
    "Your Exclusive Welcome Discount",
    `<div style="text-align:center;background:#FFF7ED;border:2px dashed #EA580C;padding:25px;border-radius:12px;margin:20px 0;">
<h2 style="color:#EA580C;margin:0 0 6px;">{{discount_value}} OFF</h2>
<p style="margin:4px 0;">{{campaign_name}}</p>
<div style="background:#FFF;padding:12px;font-size:24px;font-weight:bold;letter-spacing:3px;display:inline-block;margin:10px 0;border-radius:6px;">{{voucher_code}}</div>
<p style="font-size:13px;margin:4px 0;">Minimum purchase: {{currency}} {{minimum_purchase}}</p>
<p style="font-size:13px;color:#78350F;margin:4px 0;">Valid until: {{voucher_expiry_date}}</p>
</div>`,
    "Claim Your Voucher", "{{website_url}}/#/shop?coupon={{voucher_code}}", ["customer_first_name", "discount_value", "campaign_name", "voucher_code", "currency", "minimum_purchase", "voucher_expiry_date"]);

  add("EM-105", "G", "Exclusive promotional voucher", "Targeted promo", "MARKETING", "marketing",
    "An exclusive {{discount_value}} reward for you!",
    "Curated private offer for our valued client.",
    "Exclusive Client Voucher",
    `<p>As a valued client, we have prepared an exclusive {{discount_value}} reward for your next project renovation.</p>
<div style="text-align:center;background:#EFF6FF;border:2px dashed #2563EB;padding:20px;border-radius:10px;margin:20px 0;">
<span style="font-size:24px;font-weight:bold;letter-spacing:2px;color:#1E40AF;">{{voucher_code}}</span>
</div>`,
    "Shop Exclusive Collection", "{{website_url}}/#/shop", ["customer_first_name", "discount_value", "voucher_code"]);

  add("EM-106", "G", "Voucher successfully claimed", "Claim action", "TRANSACTIONAL", "marketing",
    "Voucher {{voucher_code}} claimed to your wallet",
    "Ready to auto-apply at checkout.",
    "Voucher Claimed",
    `<p>You have successfully added voucher <strong>{{voucher_code}}</strong> to your digital rewards wallet.</p>`,
    "View Wallet", "{{website_url}}/#/profile", ["customer_first_name", "voucher_code"]);

  add("EM-107", "G", "Voucher expiry reminder", "Expiry imminent", "MARKETING", "marketing",
    "Don't let your {{discount_value}} voucher expire!",
    "Your savings voucher expires in {{hours_or_days_left}}.",
    "Voucher Expiry Reminder",
    `<p>Your voucher <strong>{{voucher_code}}</strong> will expire on <strong>{{voucher_expiry_date}}</strong>. Claim your savings before it ends.</p>`,
    "Use Voucher Now", "{{website_url}}/#/shop", ["customer_first_name", "discount_value", "hours_or_days_left", "voucher_code", "voucher_expiry_date"]);

  add("EM-108", "G", "Voucher successfully redeemed", "Checkout redemption", "TRANSACTIONAL", "marketing",
    "You saved {{currency}} {{saved_amount}} with voucher {{voucher_code}}",
    "Confirmation of savings applied to your order.",
    "Voucher Successfully Redeemed",
    `<p>You saved <strong>{{currency}} {{saved_amount}}</strong> on order <strong>{{order_number}}</strong> using code <strong>{{voucher_code}}</strong>.</p>`,
    "View Order", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "currency", "saved_amount", "order_number", "voucher_code"]);

  add("EM-109", "G", "Free delivery voucher available", "Spend reward", "MARKETING", "marketing",
    "Unlock free delivery on your next purchase",
    "Zero delivery charges on eligible orders.",
    "Free Delivery Voucher",
    `<div style="text-align:center;padding:25px;background:#ECFDF5;border-radius:10px;margin:20px 0;">
<h2 style="color:#047857;margin:0 0 8px;">FREE DELIVERY</h2>
<p style="margin:4px 0;">Minimum order: <strong>{{currency}} {{delivery_threshold}}</strong></p>
<p style="font-size:13px;color:#065F46;margin:4px 0;">Valid until {{expiry_date}}</p>
</div>`,
    "Claim Free Delivery", "{{website_url}}/#/shop", ["customer_first_name", "currency", "delivery_threshold", "expiry_date"]);

  add("EM-110", "G", "Free delivery voucher claimed", "Claim action", "TRANSACTIONAL", "marketing",
    "Free delivery benefit active in your account",
    "Applied automatically to your next order.",
    "Free Delivery Active",
    `<p>Your free delivery benefit is active and ready to use at checkout.</p>`,
    "Start Shopping", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-111", "G", "Free gift unlocked", "Order milestone", "MARKETING", "marketing",
    "You've unlocked a special gift with your purchase!",
    "Complimentary architectural accessory included.",
    "Free Gift Unlocked",
    `<p>Congratulations! Your recent purchase qualified you for a complimentary <strong>{{gift_name}}</strong>.</p>`,
    "Claim Gift", "{{website_url}}/#/profile", ["customer_first_name", "gift_name"]);

  add("EM-112", "G", "Gift box available", "Seasonal gift box", "MARKETING", "marketing",
    "A surprise gift box is waiting for you",
    "Unwrap your loyalty reward.",
    "Gift Box Ready To Open",
    `<p>We appreciate your ongoing patronage. An exclusive virtual gift box is waiting in your dashboard.</p>`,
    "Unwrap Gift Box", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-113", "G", "Mystery gift revealed", "Gift unwrap", "MARKETING", "marketing",
    "Your mystery gift is revealed: {{gift_name}}",
    "See what you won today.",
    "Mystery Gift Revealed!",
    `<p>You revealed: <strong>{{gift_name}}</strong>! This reward has been linked to your account.</p>`,
    "Redeem Reward", "{{website_url}}/#/profile", ["customer_first_name", "gift_name"]);

  add("EM-114", "G", "Gift successfully claimed", "Claim confirmed", "TRANSACTIONAL", "marketing",
    "Gift successfully claimed — {{gift_name}}",
    "Your gift will be dispatched with your order.",
    "Gift Claimed",
    `<p>Your reward <strong>{{gift_name}}</strong> has been added to dispatch queue #{{order_number}}.</p>`,
    "View Dispatch", "{{website_url}}/#/track-order", ["customer_first_name", "gift_name", "order_number"]);

  add("EM-115", "G", "Digital gift card purchased", "Gift card purchase", "TRANSACTIONAL", "payments",
    "Your digital gift card purchase is confirmed",
    "Gift card code and receipt.",
    "Gift Card Order Confirmed",
    `<p>Thank you for purchasing a {{brand_name}} digital gift card valued at <strong>{{currency}} {{gift_card_value}}</strong>.</p>`,
    "View Gift Card Details", "{{website_url}}/#/profile", ["customer_first_name", "currency", "gift_card_value"]);

  add("EM-116", "G", "Digital gift card received", "Recipient notified", "TRANSACTIONAL", "marketing",
    "{{sender_name}} sent you a {{currency}} {{gift_card_value}} gift card!",
    "Spend your gift card on architectural furniture and joinery.",
    "You Received a Gift Card!",
    `<div style="text-align:center;padding:25px;background:#FAF5FF;border-radius:12px;margin:20px 0;border:2px solid #C084FC;">
<h2 style="color:#7E22CE;margin:0 0 8px;">{{currency}} {{gift_card_value}}</h2>
<p style="margin:4px 0;">From: <strong>{{sender_name}}</strong></p>
<p style="font-style:italic;margin:10px 0;">"{{gift_message}}"</p>
<div style="background:#FFF;padding:12px;font-size:22px;font-weight:bold;letter-spacing:3px;display:inline-block;margin:10px 0;">{{gift_card_code}}</div>
</div>`,
    "Redeem Your Gift Card", "{{website_url}}/#/shop", ["customer_first_name", "sender_name", "currency", "gift_card_value", "gift_message", "gift_card_code"]);

  add("EM-117", "G", "Gift card balance reminder", "Balance inquiry", "MARKETING", "marketing",
    "You have {{currency}} {{balance_amount}} remaining on your gift card",
    "Spend your balance on our latest collections.",
    "Gift Card Balance Reminder",
    `<p>Don't forget! You have an unspent balance of <strong>{{currency}} {{balance_amount}}</strong> on your gift card <strong>{{gift_card_code}}</strong>.</p>`,
    "Shop Collections", "{{website_url}}/#/shop", ["customer_first_name", "currency", "balance_amount", "gift_card_code"]);

  add("EM-118", "G", "Birthday promotional offer", "Customer birthday", "MARKETING", "marketing",
    "Happy Birthday from {{brand_name}}! Here is your gift",
    "Celebrate with exclusive savings on your special day.",
    "A Birthday Gift Just for You",
    `<p>Wishing you a wonderful birthday! Celebrate in style with a <strong>{{birthday_discount}}</strong> celebratory discount with code <strong>{{birthday_code}}</strong>.</p>`,
    "Claim Birthday Offer", "{{website_url}}/#/shop?coupon={{birthday_code}}", ["customer_first_name", "birthday_discount", "birthday_code"]);

  add("EM-119", "G", "Anniversary promotional offer", "Customer anniversary", "MARKETING", "marketing",
    "Happy Anniversary with {{brand_name}}!",
    "Thank you for being part of our design journey.",
    "Celebrating Our Anniversary Together",
    `<p>It has been {{years_with_us}} year(s) since you joined {{brand_name}}. Thank you for your continued trust in our craft.</p>`,
    "View Anniversary Rewards", "{{website_url}}/#/profile", ["customer_first_name", "years_with_us"]);

  add("EM-120", "G", "Flash sale announcement", "Flash sale live", "MARKETING", "marketing",
    "Flash Sale: Up to {{max_discount}} OFF for the next 24 hours",
    "Unmissable limited-time savings across showroom stock.",
    "Flash Sale Is Now Live!",
    `<p>For the next 24 hours only, take advantage of exceptional discounts across select aluminium partitions, designer chairs and luxury doors.</p>`,
    "Shop Flash Sale", "{{website_url}}/#/deals", ["customer_first_name", "max_discount"]);

  add("EM-121", "G", "Flash sale ending soon", "Final hours", "MARKETING", "marketing",
    "Final Hours: Flash sale ends tonight!",
    "Last chance to claim up to {{max_discount}} off.",
    "Flash Sale Ending Soon",
    `<p>Only {{hours_remaining}} hours left before prices return to regular rates.</p>`,
    "Grab Final Deals", "{{website_url}}/#/deals", ["customer_first_name", "hours_remaining"]);

  add("EM-122", "G", "Seasonal sale announcement", "Seasonal kickoff", "MARKETING", "marketing",
    "Welcome the season: The {{season_name}} Collection & Sale",
    "Explore seasonal discounts and fresh showroom designs.",
    "The {{season_name}} Architectural Showcase",
    `<p>Refresh your residential or corporate spaces with our signature {{season_name}} promotions.</p>`,
    "Discover Collection", "{{website_url}}/#/shop", ["customer_first_name", "season_name"]);

  add("EM-123", "G", "Festival promotion", "Festive campaign", "MARKETING", "marketing",
    "Festive greetings & exclusive holiday offers",
    "Celebrate this festive season with elevated living spaces.",
    "Special Festive Showcase",
    `<p>Warm festive wishes from all of us at {{brand_name}}. Enjoy curated holiday packages and expedited site delivery.</p>`,
    "Explore Festive Offers", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-124", "G", "Exclusive product launch", "New line debut", "MARKETING", "sales",
    "Introducing our latest breakthrough: {{product_name}}",
    "Architectural elegance redefined.",
    "New Product Reveal: {{product_name}}",
    `<p>We are proud to introduce <strong>{{product_name}}</strong> — crafted with ultra-slim anodized framing and double-glazed acoustic dampening.</p>`,
    "Experience The Design", "{{website_url}}/#/products", ["customer_first_name", "product_name"]);

  add("EM-125", "G", "Limited-edition collection", "Limited release", "MARKETING", "sales",
    "Limited Release: The {{collection_name}} Collection",
    "Only {{piece_count}} numbered pieces available.",
    "Limited-Edition Architectural Suite",
    `<p>An exclusive release for visionary architects and homeowners. Each piece is individually certified with a master joiner hallmark.</p>`,
    "View Limited Pieces", "{{website_url}}/#/shop", ["customer_first_name", "collection_name", "piece_count"]);

  add("EM-126", "G", "Clearance sale", "Stock clearance", "MARKETING", "marketing",
    "Showroom Clearance: Final pieces at up to {{clearance_discount}} off",
    "Floor stock and display models priced to move.",
    "Showroom Floor Clearance",
    `<p>We are making room for our new imported profile lines. Browse certified display pieces at clearance pricing.</p>`,
    "Shop Clearance", "{{website_url}}/#/deals", ["customer_first_name", "clearance_discount"]);

  add("EM-127", "G", "Buy more, save more campaign", "Tiered discount", "MARKETING", "marketing",
    "Buy More, Save More: Tiered discounts for whole-home projects",
    "Up to 25% savings on multi-room bundles.",
    "Multi-Room Project Tiered Savings",
    `<p>Furnishing an entire home or commercial development? Unlock tiered discounts of up to 25% on volume orders.</p>`,
    "View Bundle Tiers", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-128", "G", "Cashback successfully earned", "Cashback reward", "TRANSACTIONAL", "marketing",
    "You earned {{currency}} {{cashback_amount}} cashback!",
    "Added to your wallet from order {{order_number}}.",
    "Cashback Credited",
    `<p>We have credited <strong>{{currency}} {{cashback_amount}}</strong> cashback into your account from your recent order <strong>{{order_number}}</strong>.</p>`,
    "Check Wallet Balance", "{{website_url}}/#/profile", ["customer_first_name", "currency", "cashback_amount", "order_number"]);

  add("EM-129", "G", "Cashback expiry reminder", "Cashback sunset", "MARKETING", "marketing",
    "Your {{currency}} {{cashback_amount}} cashback is expiring soon",
    "Use your balance before {{expiry_date}}.",
    "Cashback Expiry Notice",
    `<p>Your pending cashback balance of <strong>{{currency}} {{cashback_amount}}</strong> will expire on <strong>{{expiry_date}}</strong>.</p>`,
    "Spend Cashback", "{{website_url}}/#/shop", ["customer_first_name", "currency", "cashback_amount", "expiry_date"]);

  add("EM-130", "G", "Personalized discount offer", "AI recommendation", "MARKETING", "marketing",
    "A personalized {{discount_rate}} discount crafted for your next project",
    "Special discount on categories you love.",
    "Personalized Project Discount",
    `<p>Based on your architectural interests, we've unlocked a personalized {{discount_rate}} discount on all <strong>{{favorite_category}}</strong>.</p>`,
    "Apply My Discount", "{{website_url}}/#/shop", ["customer_first_name", "discount_rate", "favorite_category"]);

  // --- Category H: Loyalty and Membership (EM-131 to EM-147) ---
  add("EM-131", "H", "Loyalty program welcome", "Program enrollment", "TRANSACTIONAL", "marketing",
    "Welcome to the {{brand_name}} Fabriconix VIP Club",
    "Start earning reward points on every architectural commission.",
    "Welcome to Our VIP Rewards Club",
    `<p>Thank you for enrolling in our Loyalty & Rewards Program. You now earn 1 point for every {{currency}} 100 spent, unlocking private showroom previews and concierge delivery.</p>`,
    "View My Tier Status", "{{website_url}}/#/profile", ["customer_first_name", "currency"]);

  add("EM-132", "H", "Reward points earned", "Points accrued", "TRANSACTIONAL", "marketing",
    "You just earned +{{points_earned}} reward points!",
    "Your loyalty balance is growing.",
    "Reward Points Credited",
    `<p>You earned <strong>+{{points_earned}} points</strong> from order <strong>{{order_number}}</strong>. Your current points balance: <strong>{{total_points}}</strong>.</p>`,
    "Redeem Rewards", "{{website_url}}/#/profile", ["customer_first_name", "points_earned", "order_number", "total_points"]);

  add("EM-133", "H", "Reward points redeemed", "Points spent", "TRANSACTIONAL", "marketing",
    "You redeemed {{points_redeemed}} points on your purchase",
    "Savings applied to order {{order_number}}.",
    "Points Redeemed",
    `<p>You successfully redeemed <strong>{{points_redeemed}} points</strong> for a savings of <strong>{{currency}} {{discount_value}}</strong> on order {{order_number}}.</p>`,
    "View Receipt", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "points_redeemed", "currency", "discount_value", "order_number"]);

  add("EM-134", "H", "Reward points expiring", "Points expiring", "MARKETING", "marketing",
    "Notice: {{expiring_points}} reward points are expiring soon",
    "Redeem your points before {{expiry_date}}.",
    "Points Expiry Warning",
    `<p>You have <strong>{{expiring_points}} points</strong> set to expire on <strong>{{expiry_date}}</strong>. Turn them into instant store discounts today.</p>`,
    "Convert to Voucher", "{{website_url}}/#/profile", ["customer_first_name", "expiring_points", "expiry_date"]);

  add("EM-135", "H", "Monthly loyalty statement", "Monthly summary", "MARKETING", "marketing",
    "Your {{month_name}} VIP Rewards Statement",
    "Summary of points earned, redeemed and current tier perks.",
    "Monthly Loyalty Statement",
    `<table width="100%" cellpadding="8" style="background:#F8FAFC;border-radius:6px;margin:15px 0;">
<tr><td style="color:#64748B;">Current Tier</td><td><strong style="color:#00A68D;">{{membership_tier}}</strong></td></tr>
<tr><td style="color:#64748B;">Available Points</td><td><strong>{{total_points}}</strong></td></tr>
<tr><td style="color:#64748B;">Points Value</td><td><strong>{{currency}} {{points_cash_value}}</strong></td></tr>
</table>`,
    "View Full Statement", "{{website_url}}/#/profile", ["customer_first_name", "month_name", "membership_tier", "total_points", "currency", "points_cash_value"]);

  add("EM-136", "H", "Membership upgraded", "Tier promotion", "TRANSACTIONAL", "marketing",
    "Congratulations! You've reached {{new_tier}} status",
    "Unlock premium concierge services and deeper discounts.",
    "Membership Tier Upgraded",
    `<div style="text-align:center;padding:25px;background:#F0FDF4;border-radius:12px;margin:20px 0;border:2px solid #86EFAC;">
<h2 style="color:#15803D;margin:0 0 6px;">{{new_tier}} VIP Status</h2>
<p style="margin:0;">You have unlocked 10% off custom orders, complimentary laser measurement and dedicated account management.</p>
</div>`,
    "Explore Tier Benefits", "{{website_url}}/#/profile", ["customer_first_name", "new_tier"]);

  add("EM-137", "H", "Membership downgraded", "Tier adjustment", "OPERATIONAL", "marketing",
    "Update on your {{brand_name}} membership status",
    "Information regarding your annual tier evaluation.",
    "Membership Status Update",
    `<p>Following your annual review, your tier has adjusted to <strong>{{current_tier}}</strong>. Complete a purchase of {{currency}} {{needed_spend}} to reinstate {{target_tier}} status.</p>`,
    "View Tier Goals", "{{website_url}}/#/profile", ["customer_first_name", "current_tier", "currency", "needed_spend", "target_tier"]);

  add("EM-138", "H", "Premium membership activated", "Subscription active", "TRANSACTIONAL", "marketing",
    "Welcome to {{brand_name}} Prime Corporate Club",
    "Your premium subscription is active.",
    "Prime Membership Activated",
    `<p>Your subscription is active. Enjoy unlimited priority deliveries, free 3D CAD visualization revisions, and 48-hour prototype turnaround.</p>`,
    "Access Prime Portal", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-139", "H", "Membership renewal reminder", "Renewal due", "OPERATIONAL", "payments",
    "Your Prime Membership renews on {{renewal_date}}",
    "Upcoming subscription billing advisory.",
    "Membership Renewal Advisory",
    `<p>Your annual Prime Membership will renew on <strong>{{renewal_date}}</strong> for <strong>{{currency}} {{renewal_fee}}</strong>.</p>`,
    "Manage Membership", "{{website_url}}/#/profile", ["customer_first_name", "renewal_date", "currency", "renewal_fee"]);

  add("EM-140", "H", "Membership expired", "Lapsed status", "OPERATIONAL", "marketing",
    "Your Prime Membership has expired",
    "Reactivate to retain your premium corporate benefits.",
    "Membership Expired",
    `<p>Your Prime benefits have lapsed. Renew today to restore your priority manufacturing queue.</p>`,
    "Renew Membership", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-141", "H", "Membership successfully renewed", "Renewal confirmed", "TRANSACTIONAL", "payments",
    "Prime Membership successfully renewed!",
    "Thank you for renewing your annual subscription.",
    "Membership Renewed",
    `<p>Your Prime status is locked in for another 12 months through <strong>{{valid_until}}</strong>.</p>`,
    "View Account", "{{website_url}}/#/profile", ["customer_first_name", "valid_until"]);

  add("EM-142", "H", "VIP exclusive invitation", "VIP event", "MARKETING", "marketing",
    "Exclusive Invitation: Annual Architectural Showcase & Gala",
    "Private preview evening for VIP members.",
    "You Are Invited: VIP Gala Night",
    `<p>Join our directors, master fabricators and lead architects for an evening of champagne, product unveilings and private consultation sessions.</p>`,
    "RSVP Your Attendance", "{{website_url}}/#/contact", ["customer_first_name"]);

  add("EM-143", "H", "Early-access sale invitation", "Early access", "MARKETING", "marketing",
    "VIP Early Access: Shop new collections 48 hours before public launch",
    "Exclusive private window for VIP members.",
    "Private Early-Access Window",
    `<p>As a VIP member, you have 48-hour priority access to our limited architectural arrivals before the general public.</p>`,
    "Enter Early-Access Portal", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-144", "H", "Referral invitation", "Refer a friend", "MARKETING", "marketing",
    "Give {{referral_gift}} to a friend, get {{reward_gift}} for yourself",
    "Share the joy of bespoke architectural craftsmanship.",
    "Share Innovista Fabriconix With Friends",
    `<p>Share your personal referral code <strong>{{referral_code}}</strong>. When your friend places their first order, you both receive reward credits.</p>`,
    "Share Referral Link", "{{website_url}}/#/profile", ["customer_first_name", "referral_gift", "reward_gift", "referral_code"]);

  add("EM-145", "H", "Successful referral confirmation", "Friend ordered", "TRANSACTIONAL", "marketing",
    "Your friend {{friend_name}} just placed their first order!",
    "Thank you for spreading the word.",
    "Successful Referral!",
    `<p>Your friend <strong>{{friend_name}}</strong> has completed an order using your link. Your reward credit is ready.</p>`,
    "View Rewards", "{{website_url}}/#/profile", ["customer_first_name", "friend_name"]);

  add("EM-146", "H", "Referral reward earned", "Credit awarded", "TRANSACTIONAL", "marketing",
    "You earned a {{currency}} {{reward_amount}} referral bonus",
    "Bonus credited to your account.",
    "Referral Bonus Credited",
    `<p>We've added <strong>{{currency}} {{reward_amount}}</strong> to your digital wallet as a thank-you for your referral.</p>`,
    "Redeem Bonus", "{{website_url}}/#/shop", ["customer_first_name", "currency", "reward_amount"]);

  add("EM-147", "H", "Shopping milestone achieved", "Milestone reached", "MARKETING", "marketing",
    "Celebration: You've completed {{orders_count}} orders with us!",
    "Thank you for being our loyal patron.",
    "Milestone Achieved: {{orders_count}} Orders",
    `<p>To mark this milestone, we've loaded a complimentary bespoke maintenance kit to your account.</p>`,
    "Claim Milestone Gift", "{{website_url}}/#/profile", ["customer_first_name", "orders_count"]);

  // --- Category I: Product Discovery and Recommendations (EM-148 to EM-162) ---
  add("EM-148", "I", "New arrivals announcement", "Catalog addition", "MARKETING", "marketing",
    "Fresh in the showroom: Discover our latest architectural arrivals",
    "Explore brand new doors, partitions and luxury furniture.",
    "New Arrivals Are Here",
    `<p>Our fabrication studios have unveiled fresh designs in thermal-break sliding doors, minimalist pivot gates, and artisan lounge chairs.</p>`,
    "Explore New Arrivals", "{{website_url}}/#/products", ["customer_first_name"]);

  add("EM-149", "I", "Best-selling products", "Monthly top picks", "MARKETING", "marketing",
    "Top architectural picks chosen by leading architects this month",
    "See what clients are raving about.",
    "Most Coveted Designs",
    `<p>Discover our top-rated structural and furniture pieces selected for residential luxury villas and corporate offices.</p>`,
    "View Best Sellers", "{{website_url}}/#/products", ["customer_first_name"]);

  add("EM-150", "I", "Trending products", "Trending surge", "MARKETING", "marketing",
    "Trending now: Minimalist slimline aluminium systems",
    "The hottest trend in modern architectural glasswork.",
    "Trending Across Projects",
    `<p>Slim sightlines and floor-to-ceiling glass are dominating modern residential projects. Explore the trend.</p>`,
    "View Trending Systems", "{{website_url}}/#/products", ["customer_first_name"]);

  add("EM-151", "I", "Recommended products", "Recommendation engine", "MARKETING", "marketing",
    "Curated especially for you: Handpicked recommendations",
    "Pieces selected based on your recent project explorations.",
    "Curated for Your Spaces",
    `<p>Based on your view history, our design consultants curated these matching fixtures for your project.</p>`,
    "View Recommendations", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-152", "I", "Recently viewed products reminder", "Browse abandonment", "MARKETING", "marketing",
    "Take another look: {{product_name}} is waiting",
    "Still thinking about your architectural selection?",
    "Revisit Your Selection",
    `<p>You recently explored <strong>{{product_name}}</strong>. Our design engineering desk is available to answer any dimensional or material questions.</p>`,
    "View Product Specs", "{{website_url}}/#/products", ["customer_first_name", "product_name"]);

  add("EM-153", "I", "Frequently bought together", "Cross-sell", "MARKETING", "sales",
    "Complete the look: Hardware & accessories for {{product_name}}",
    "Hardware pairings recommended by master joiners.",
    "Perfect Pairings",
    `<p>Clients who installed <strong>{{product_name}}</strong> frequently complemented it with acoustic drop seals and multi-point mortise locksets.</p>`,
    "View Complementary Items", "{{website_url}}/#/shop", ["customer_first_name", "product_name"]);

  add("EM-154", "I", "Back-in-stock notification", "Inventory alert", "TRANSACTIONAL", "marketing",
    "{{product_name}} is back in stock!",
    "Available now for immediate dispatch.",
    "Back In Stock: {{product_name}}",
    `<div style="text-align:center;background:#F9FAFB;padding:20px;border-radius:10px;margin:15px 0;">
<h2>{{product_name}}</h2>
<p style="font-size:24px;font-weight:bold;color:#00A68D;margin:8px 0;">{{currency}} {{product_price}}</p>
<p style="color:#047857;font-weight:600;margin:0;">Available For Immediate Order</p>
</div>`,
    "Order Item Now", "{{website_url}}/#/products", ["customer_first_name", "product_name", "currency", "product_price"]);

  add("EM-155", "I", "Product price-drop alert", "Price drop trigger", "MARKETING", "marketing",
    "Good news! The price of {{product_name}} has dropped",
    "Take advantage of recent material price adjustments.",
    "Price Drop Alert: {{product_name}}",
    `<div style="text-align:center;padding:25px;background:#FFF7ED;border-radius:8px;margin:15px 0;">
<h3>{{product_name}}</h3>
<p style="color:#777;text-decoration:line-through;margin:4px 0;">{{currency}} {{previous_price}}</p>
<p style="font-size:28px;font-weight:bold;color:#EA580C;margin:6px 0;">{{currency}} {{current_price}}</p>
<p style="margin:4px 0;">You save <strong>{{currency}} {{saving_amount}}</strong></p>
</div>`,
    "Shop At New Price", "{{website_url}}/#/products", ["customer_first_name", "product_name", "currency", "previous_price", "current_price", "saving_amount"]);

  add("EM-156", "I", "Product restocking announcement", "General restock", "MARKETING", "marketing",
    "Restock Alert: Premium imported profiles have arrived",
    "European hardware and extruded stock replenished.",
    "Showroom Profiles Restocked",
    `<p>Our container of premium extruded architectural profiles and heavy-duty pivot hinges has cleared customs and is ready for fabrication.</p>`,
    "Browse Catalog", "{{website_url}}/#/products", ["customer_first_name"]);

  add("EM-157", "I", "New collection announcement", "Major line debut", "MARKETING", "marketing",
    "Unveiling The {{collection_title}} — Architectural Systems",
    "A new chapter in precision aluminium craft.",
    "The {{collection_title}} Has Landed",
    `<p>Engineered for tropical climates with triple acoustic glazing and concealed drainage weep channels.</p>`,
    "Discover The Range", "{{website_url}}/#/shop", ["customer_first_name", "collection_title"]);

  add("EM-158", "I", "Complementary accessories", "Accessory promo", "MARKETING", "sales",
    "Accessories to elevate your recent installation",
    "Finishing touches for durability and elegance.",
    "Elevate Your Installation",
    `<p>Keep your architectural systems looking immaculate with our specialist cleaning pastes and silicone lubricant sprays.</p>`,
    "View Accessories", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-159", "I", "Product comparison recommendations", "Comparison helper", "MARKETING", "sales",
    "Compare architectural window systems side-by-side",
    "Thermal, acoustic and wind-load performance breakdown.",
    "System Comparison Guide",
    `<p>Having trouble deciding between our Casement 45 vs Sliding 90 series? Review our side-by-side performance chart.</p>`,
    "Compare Systems", "{{website_url}}/#/resources", ["customer_first_name"]);

  add("EM-160", "I", "Personalized shopping collection", "Curated lookbook", "MARKETING", "marketing",
    "Your personalized architectural lookbook is ready",
    "Inspired by your spatial aesthetic.",
    "Your Custom Lookbook",
    `<p>Our senior stylists compiled a bespoke design guide featuring cohesive finishes across doors, furniture and ceilings.</p>`,
    "View Lookbook", "{{website_url}}/#/shop", ["customer_first_name"]);

  add("EM-161", "I", "Complete your room collection", "Room bundle", "MARKETING", "sales",
    "Complete your {{room_type}} with matching finishes",
    "Unified aesthetics from door frame to credenza.",
    "Complete Your {{room_type}}",
    `<p>Harmonize your {{room_type}} with matching champagne-gold powder-coated frames and bespoke timber-accented fittings.</p>`,
    "Complete The Room", "{{website_url}}/#/shop", ["customer_first_name", "room_type"]);

  add("EM-162", "I", "Furniture and interior design recommendations", "Design service", "MARKETING", "sales",
    "Bespoke interior design ideas for your next floor plan",
    "Complimentary space-planning mood boards.",
    "Interior Design Recommendations",
    `<p>Book a session with our in-house interior architects to visualize furniture scale and daylight flow.</p>`,
    "Schedule Design Session", "{{website_url}}/#/contact", ["customer_first_name"]);

  // --- Category J: Warranty and After-Sales Services (EM-163 to EM-180) ---
  add("EM-163", "J", "Warranty registration completed", "Warranty registered", "TRANSACTIONAL", "warranty",
    "Warranty registered: Certificate #{{warranty_number}}",
    "Your architectural installation is officially protected.",
    "Warranty Registration Confirmed",
    `<p>Your warranty has been registered in our national database for <strong>{{product_name}}</strong> (Serial: <strong>{{serial_number}}</strong>).</p>`,
    "View Warranty Card", "{{website_url}}/#/profile", ["customer_first_name", "warranty_number", "product_name", "serial_number"]);

  add("EM-164", "J", "Warranty certificate issued", "Certificate ready", "TRANSACTIONAL", "warranty",
    "Your Official Warranty Certificate — {{warranty_number}}",
    "Download your sealed warranty documentation.",
    "Official Warranty Certificate",
    `<table width="100%" cellpadding="12" style="background:#F8FAFC;border-radius:8px;margin:15px 0;border:1px solid #E2E8F0;">
<tr><td style="color:#64748B;">Warranty Number</td><td><strong>{{warranty_number}}</strong></td></tr>
<tr><td style="color:#64748B;">Product</td><td><strong>{{product_name}}</strong></td></tr>
<tr><td style="color:#64748B;">Serial Number</td><td><strong>{{serial_number}}</strong></td></tr>
<tr><td style="color:#64748B;">Activation Date</td><td>{{warranty_start_date}}</td></tr>
<tr><td style="color:#64748B;">Expiry Date</td><td><strong>{{warranty_expiry_date}}</strong></td></tr>
<tr><td style="color:#64748B;">Coverage</td><td>{{warranty_coverage}}</td></tr>
</table>
<p style="font-size:13px;color:#64748B;">Please retain this email and certificate for future service verification.</p>`,
    "Download Certificate PDF", "{{website_url}}/#/profile", ["customer_first_name", "warranty_number", "product_name", "serial_number", "warranty_start_date", "warranty_expiry_date", "warranty_coverage"]);

  add("EM-165", "J", "Warranty activation confirmation", "Activation completed", "TRANSACTIONAL", "warranty",
    "Warranty coverage active for {{product_name}}",
    "Peace of mind with multi-year structural backing.",
    "Warranty Coverage Active",
    `<p>Your structural guarantee covering aluminium extrusion integrity, anodization, and hardware mechanisms is live.</p>`,
    "View Coverage Terms", "{{website_url}}/#/profile", ["customer_first_name", "product_name"]);

  add("EM-166", "J", "Warranty expiry reminder", "Expiry in 30 days", "OPERATIONAL", "warranty",
    "Warranty alert: Coverage for {{product_name}} expires in {{days_left}} days",
    "Schedule a complimentary pre-expiry inspection.",
    "Warranty Expiry Advisory",
    `<p>Your warranty on <strong>{{product_name}}</strong> (Certificate: {{warranty_number}}) will conclude on <strong>{{warranty_expiry_date}}</strong>.</p>
<p>We recommend booking a complimentary pre-expiry health check to verify roller alignment, weather seals, and lock tightness.</p>`,
    "Book Health Check", "{{website_url}}/#/contact", ["customer_first_name", "product_name", "days_left", "warranty_number", "warranty_expiry_date"]);

  add("EM-167", "J", "Extended warranty offer", "Warranty extension", "MARKETING", "warranty",
    "Protect your investment: Extend your warranty by up to 5 years",
    "Comprehensive coverage against weathering and mechanical wear.",
    "Extended Warranty Protection",
    `<p>Keep your architectural systems protected beyond the standard guarantee with our 3-year or 5-year extended warranty packages.</p>`,
    "View Extension Options", "{{website_url}}/#/profile", ["customer_first_name"]);

  add("EM-168", "J", "Extended warranty confirmation", "Extension confirmed", "TRANSACTIONAL", "warranty",
    "Extended warranty confirmed — Policy {{policy_number}}",
    "Your extended protection is locked in.",
    "Extended Warranty Active",
    `<p>Your policy <strong>{{policy_number}}</strong> is active through <strong>{{new_expiry_date}}</strong>.</p>`,
    "Download Policy", "{{website_url}}/#/profile", ["customer_first_name", "policy_number", "new_expiry_date"]);

  add("EM-169", "J", "Warranty claim received", "Claim filed", "TRANSACTIONAL", "warranty",
    "Warranty claim received — Claim #{{claim_number}}",
    "Our engineering desk is reviewing your claim details.",
    "Warranty Claim Registered",
    `<p>We have logged your warranty claim <strong>#{{claim_number}}</strong> for item <strong>{{product_name}}</strong>. A service engineer will review photos and contact you within 24 hours.</p>`,
    "Track Claim Status", "{{website_url}}/#/profile", ["customer_first_name", "claim_number", "product_name"]);

  add("EM-170", "J", "Warranty claim under review", "Review in progress", "OPERATIONAL", "warranty",
    "Update: Warranty claim #{{claim_number}} is under engineering review",
    "Evaluating defect documentation and site conditions.",
    "Claim In Engineering Review",
    `<p>Our senior technical director is assessing your claim details to authorize parts replacement or field technician dispatch.</p>`,
    "View Notes", "{{website_url}}/#/profile", ["customer_first_name", "claim_number"]);

  add("EM-171", "J", "Warranty claim approved", "Claim accepted", "TRANSACTIONAL", "warranty",
    "Your warranty claim #{{claim_number}} has been approved",
    "Replacement parts and technician dispatch authorized.",
    "Warranty Claim Approved",
    `<p>We are pleased to inform you that claim <strong>#{{claim_number}}</strong> is approved. All replacement components and site labor are 100% covered under warranty.</p>`,
    "Schedule Repair Visit", "{{website_url}}/#/contact", ["customer_first_name", "claim_number"]);

  add("EM-172", "J", "Warranty claim rejected", "Claim non-covered", "OPERATIONAL", "warranty",
    "Notice regarding warranty claim #{{claim_number}}",
    "Detailed evaluation results.",
    "Warranty Claim Assessment",
    `<p>Following site review, claim <strong>#{{claim_number}}</strong> could not be accommodated under manufacturer warranty due to: <em>{{rejection_reason}}</em>. We can provide a subsidized repair quotation.</p>`,
    "Request Repair Quote", "{{website_url}}/#/contact", ["customer_first_name", "claim_number", "rejection_reason"]);

  add("EM-173", "J", "Product inspection scheduled", "Inspection booked", "TRANSACTIONAL", "warranty",
    "Warranty inspection visit scheduled for {{visit_date}}",
    "Field engineer assignment confirmed.",
    "Inspection Visit Confirmed",
    `<p>Technician <strong>{{technician_name}}</strong> will visit your site on <strong>{{visit_date}}</strong> between <strong>{{visit_time}}</strong> to inspect the installation.</p>`,
    "View Appointment", "{{website_url}}/#/profile", ["customer_first_name", "technician_name", "visit_date", "visit_time"]);

  add("EM-174", "J", "Warranty replacement approved", "Replacement OK", "TRANSACTIONAL", "warranty",
    "Replacement unit approved for claim #{{claim_number}}",
    "Brand new fabricated unit scheduled.",
    "Replacement Unit Scheduled",
    `<p>A brand new fabricated unit will replace the defective system under claim <strong>#{{claim_number}}</strong>. Production reference: <strong>{{job_card_ref}}</strong>.</p>`,
    "Track Fabrication", "{{website_url}}/#/track-order", ["customer_first_name", "claim_number", "job_card_ref"]);

  add("EM-175", "J", "Warranty service completed", "Service closed", "TRANSACTIONAL", "warranty",
    "Warranty service completed — Claim #{{claim_number}}",
    "Service sign-off and renewed clearance.",
    "Service Completed & Verified",
    `<p>Warranty repair works under claim <strong>#{{claim_number}}</strong> have been completed and verified on site.</p>`,
    "Download Service Slip", "{{website_url}}/#/profile", ["customer_first_name", "claim_number"]);

  add("EM-176", "J", "Maintenance reminder", "Maintenance due", "OPERATIONAL", "maintenance",
    "Scheduled maintenance reminder for {{product_name}}",
    "Keep your architectural mechanisms operating effortlessly.",
    "Scheduled Maintenance Reminder",
    `<div style="background:#F8FAFC;padding:20px;border-radius:8px;margin:15px 0;">
<p style="margin:4px 0;"><strong>Product:</strong> {{product_name}}</p>
<p style="margin:4px 0;"><strong>Last Service:</strong> {{last_service_date}}</p>
<p style="margin:4px 0;"><strong>Next Recommended Service:</strong> {{next_service_date}}</p>
<p style="margin:4px 0;"><strong>Recommended Scope:</strong> {{service_type}}</p>
</div>
<p>Periodic lubrication and track cleaning prevents air-gap degradation and maintains acoustic ratings.</p>`,
    "Schedule Maintenance", "{{website_url}}/#/contact", ["customer_first_name", "product_name", "last_service_date", "next_service_date", "service_type"]);

  add("EM-177", "J", "Maintenance request received", "Request received", "TRANSACTIONAL", "maintenance",
    "Maintenance request received — Ref #{{maintenance_ref}}",
    "Our field services desk is scheduling a technician.",
    "Maintenance Request Registered",
    `<p>We have logged your routine maintenance inquiry for <strong>{{product_name}}</strong> under reference <strong>{{maintenance_ref}}</strong>.</p>`,
    "View Request", "{{website_url}}/#/profile", ["customer_first_name", "product_name", "maintenance_ref"]);

  add("EM-178", "J", "Maintenance quotation issued", "Quote ready", "TRANSACTIONAL", "maintenance",
    "Maintenance service estimate — {{quotation_number}}",
    "Detailed scope and pricing for preventive servicing.",
    "Maintenance Quotation",
    `<p>Please find attached our quotation of <strong>{{currency}} {{quote_total}}</strong> for complete roller recalibration and gasket restoration.</p>`,
    "Approve Quotation", "{{website_url}}/#/profile", ["customer_first_name", "quotation_number", "currency", "quote_total"]);

  add("EM-179", "J", "Maintenance appointment confirmation", "Appointment set", "TRANSACTIONAL", "maintenance",
    "Maintenance appointment confirmed for {{service_date}}",
    "Confirmed technician visit.",
    "Maintenance Appointment Confirmed",
    `<p>Our certified technician will arrive on <strong>{{service_date}}</strong> at <strong>{{service_time}}</strong> to execute maintenance protocol.</p>`,
    "View Service Details", "{{website_url}}/#/profile", ["customer_first_name", "service_date", "service_time"]);

  add("EM-180", "J", "Maintenance completed", "Service signoff", "TRANSACTIONAL", "maintenance",
    "Maintenance service completed successfully",
    "Your service log has been updated.",
    "Maintenance Completed",
    `<p>Your architectural system was serviced, aligned, and sealed on <strong>{{completed_date}}</strong>. Next routine service recommended in 12 months.</p>`,
    "View Service Log", "{{website_url}}/#/profile", ["customer_first_name", "completed_date"]);

  // --- Category K: Installation and Professional Services (EM-181 to EM-196) ---
  add("EM-181", "K", "Installation request received", "Installation booked", "TRANSACTIONAL", "maintenance",
    "Installation request received for order {{order_number}}",
    "Our site engineering team is planning installation logistics.",
    "Installation Request Logged",
    `<p>We have received your site installation booking for order <strong>{{order_number}}</strong>. We will coordinate scaffolding and anchor clearances.</p>`,
    "View Installation Details", "{{website_url}}/#/profile", ["customer_first_name", "order_number"]);

  add("EM-182", "K", "Installation quotation", "Installation pricing", "TRANSACTIONAL", "maintenance",
    "Installation quotation for order {{order_number}}",
    "Structural mounting and glazing installation estimate.",
    "Installation Quotation",
    `<p>The quotation for white-glove site installation is <strong>{{currency}} {{installation_price}}</strong>.</p>`,
    "Approve Installation", "{{website_url}}/#/profile", ["customer_first_name", "order_number", "currency", "installation_price"]);

  add("EM-183", "K", "Installation booking confirmation", "Booking locked", "TRANSACTIONAL", "maintenance",
    "Installation booking confirmed for {{booking_date}}",
    "Site team reserved.",
    "Installation Booking Confirmed",
    `<p>Our certified mounting crew is confirmed for <strong>{{booking_date}} ({{booking_time}})</strong> at <strong>{{site_address}}</strong>.</p>`,
    "Review Site Requirements", "{{website_url}}/#/profile", ["customer_first_name", "booking_date", "booking_time", "site_address"]);

  add("EM-184", "K", "Technician assigned", "Crew assigned", "TRANSACTIONAL", "maintenance",
    "Technician {{technician_name}} assigned to your site",
    "Lead technician details and contact info.",
    "Lead Technician Assigned",
    `<p>Senior installation technician <strong>{{technician_name}}</strong> (Mobile: {{technician_phone}}) will oversee mounting at your location.</p>`,
    "Contact Technician", "{{website_url}}/#/contact", ["customer_first_name", "technician_name", "technician_phone"]);

  add("EM-185", "K", "Technician on the way", "Crew en route", "TRANSACTIONAL", "maintenance",
    "Our technician is on the way to your site",
    "Estimated arrival in {{eta_minutes}} minutes.",
    "Technician En Route",
    `<p>Lead technician <strong>{{technician_name}}</strong> has departed and is estimated to arrive in approximately <strong>{{eta_minutes}} minutes</strong>.</p>`,
    "View Live ETA", "{{website_url}}/#/track-order", ["customer_first_name", "technician_name", "eta_minutes"]);

  add("EM-186", "K", "Installation appointment reminder", "Appointment reminder", "OPERATIONAL", "maintenance",
    "Reminder: Site installation scheduled for tomorrow",
    "Please ensure power access and site clearance.",
    "Installation Tomorrow",
    `<p>A quick reminder that our installation team will arrive tomorrow at <strong>{{appointment_time}}</strong>.</p>`,
    "View Checklist", "{{website_url}}/#/profile", ["customer_first_name", "appointment_time"]);

  add("EM-187", "K", "Installation rescheduled", "Schedule shift", "OPERATIONAL", "maintenance",
    "Installation visit rescheduled to {{new_date}}",
    "Updated site installation appointment.",
    "Installation Rescheduled",
    `<p>Your installation visit has been rescheduled to <strong>{{new_date}} at {{new_time}}</strong>.</p>`,
    "Confirm New Date", "{{website_url}}/#/profile", ["customer_first_name", "new_date", "new_time"]);

  add("EM-188", "K", "Installation completed", "Installation signed off", "TRANSACTIONAL", "maintenance",
    "Site installation completed & commissioned",
    "Alignment, seal integrity, and cleanup verified.",
    "Installation Complete & Signed Off",
    `<p>Congratulations! Your architectural fittings for order <strong>{{order_number}}</strong> have been fully mounted, calibrated, and commissioned.</p>`,
    "View Commissioning Certificate", "{{website_url}}/#/profile", ["customer_first_name", "order_number"]);

  add("EM-189", "K", "Service cancellation confirmation", "Service cancelled", "TRANSACTIONAL", "maintenance",
    "Installation service cancelled",
    "Confirmation of cancelled service slot.",
    "Service Appointment Cancelled",
    `<p>Per your instructions, service appointment #{{service_id}} has been cancelled without penalty.</p>`,
    "Book Alternative Slot", "{{website_url}}/#/contact", ["customer_first_name", "service_id"]);

  add("EM-190", "K", "Interior design consultation booking", "Consultation booked", "TRANSACTIONAL", "sales",
    "Interior design consultation confirmed for {{consult_date}}",
    "Meet with our senior architectural spatial planner.",
    "Design Consultation Confirmed",
    `<p>Your consultation with architect <strong>{{architect_name}}</strong> is scheduled for <strong>{{consult_date}} at {{consult_time}}</strong> (Format: {{consult_format}}).</p>`,
    "Prepare Blueprint Files", "{{website_url}}/#/resources", ["customer_first_name", "architect_name", "consult_date", "consult_time", "consult_format"]);

  add("EM-191", "K", "Site inspection confirmation", "Site visit confirmed", "TRANSACTIONAL", "maintenance",
    "Site inspection confirmed for {{inspection_date}}",
    "Aperture measurement and structural readiness assessment.",
    "Site Inspection Confirmed",
    `<p>Our surveying team will arrive on <strong>{{inspection_date}}</strong> to inspect lintel alignment, finished floor levels, and water-drainage angles.</p>`,
    "View Inspection Guide", "{{website_url}}/#/profile", ["customer_first_name", "inspection_date"]);

  add("EM-192", "K", "Site measurement appointment", "Measurement booked", "TRANSACTIONAL", "maintenance",
    "Laser site measurement appointment on {{measurement_date}}",
    "Precision millimeter scanning for bespoke joinery.",
    "Laser Measurement Appointment",
    `<p>Our laser aperture surveyor is booked for <strong>{{measurement_date}} at {{measurement_time}}</strong>.</p>`,
    "View Measurement Details", "{{website_url}}/#/profile", ["customer_first_name", "measurement_date", "measurement_time"]);

  add("EM-193", "K", "Design proposal submitted", "Proposal ready", "TRANSACTIONAL", "sales",
    "Design proposal ready: {{project_name}}",
    "Review CAD renderings, material swatches, and structural layout.",
    "Design Proposal Ready",
    `<p>Our architects have finalized the spatial 3D proposal for <strong>{{project_name}}</strong>. Explore photorealistic renderings and finish specifications.</p>`,
    "Open 3D Design Proposal", "{{website_url}}/#/resources", ["customer_first_name", "project_name"]);

  add("EM-194", "K", "Design approval request", "Approval pending", "TRANSACTIONAL", "sales",
    "Action Required: Approve shop drawings for {{project_name}}",
    "Your sign-off authorizes workshop fabrication.",
    "Shop Drawing Approval Required",
    `<p>Please review and sign off on shop drawing revision <strong>{{drawing_revision}}</strong> for <strong>{{project_name}}</strong> so fabrication can begin.</p>`,
    "Review & Sign Drawings", "{{website_url}}/#/resources", ["customer_first_name", "drawing_revision", "project_name"]);

  add("EM-195", "K", "Project progress update", "Progress milestone", "TRANSACTIONAL", "sales",
    "Project progress update: {{project_name}} is {{percent_complete}}% complete",
    "Workshop photo log and timeline update.",
    "Project Milestone Progress: {{percent_complete}}%",
    `<p>Here is your weekly progress report for project <strong>{{project_name}}</strong>. Extrusion milling: 100%, Glazing assembly: {{percent_complete}}%.</p>`,
    "View Photo Log", "{{website_url}}/#/resources", ["customer_first_name", "project_name", "percent_complete"]);

  add("EM-196", "K", "Project completion confirmation", "Handover done", "TRANSACTIONAL", "sales",
    "Project {{project_name}} successfully completed & handed over",
    "Official architectural handover sign-off.",
    "Project Handover Complete",
    `<p>It has been a privilege bringing <strong>{{project_name}}</strong> to life. All fabrication, delivery and site commissioning works are closed.</p>`,
    "Download Handover Packet", "{{website_url}}/#/profile", ["customer_first_name", "project_name"]);

  // --- Category L: Customer Service and Feedback (EM-197 to EM-211) ---
  add("EM-197", "L", "Customer inquiry received", "Inquiry submitted", "TRANSACTIONAL", "customer_service",
    "We have received your inquiry — Ref #{{inquiry_ref}}",
    "Our customer experience desk is reviewing your message.",
    "Inquiry Received",
    `<p>Thank you for contacting {{brand_name}}. We have received your inquiry regarding <strong>{{inquiry_subject}}</strong> and will respond within 4 business hours.</p>`,
    "View Inquiry Status", "{{website_url}}/#/contact", ["customer_first_name", "inquiry_ref", "inquiry_subject"]);

  add("EM-198", "L", "Support ticket created", "Ticket opened", "TRANSACTIONAL", "customer_service",
    "Support ticket created — Ticket #{{ticket_number}}",
    "Your support ticket has been opened.",
    "Support Ticket #{{ticket_number}}",
    `<div style="background:#F3F4F6;padding:20px;border-radius:8px;margin:15px 0;">
<p style="margin:4px 0;"><strong>Ticket Number:</strong> {{ticket_number}}</p>
<p style="margin:4px 0;"><strong>Subject:</strong> {{ticket_subject}}</p>
<p style="margin:4px 0;"><strong>Priority:</strong> {{ticket_priority}}</p>
<p style="margin:4px 0;"><strong>Expected Response SLA:</strong> {{response_sla}}</p>
</div>`,
    "Track Support Ticket", "{{website_url}}/#/contact", ["customer_first_name", "ticket_number", "ticket_subject", "ticket_priority", "response_sla"]);

  add("EM-199", "L", "Support ticket assigned", "Agent assigned", "OPERATIONAL", "customer_service",
    "Ticket #{{ticket_number}} assigned to specialist {{agent_name}}",
    "Dedicated concierge support specialist assigned.",
    "Specialist Assigned to Your Ticket",
    `<p>Senior support engineer <strong>{{agent_name}}</strong> is handling your ticket #{{ticket_number}}.</p>`,
    "Reply to Ticket", "{{website_url}}/#/contact", ["customer_first_name", "ticket_number", "agent_name"]);

  add("EM-200", "L", "Support ticket response", "Agent reply", "TRANSACTIONAL", "customer_service",
    "New response to ticket #{{ticket_number}}: {{ticket_subject}}",
    "Our support team has provided a response.",
    "Support Response",
    `<p>Specialist <strong>{{agent_name}}</strong> has replied to your inquiry:</p>
<div style="background:#F8FAFC;border-left:4px solid #00A68D;padding:15px;border-radius:6px;margin:15px 0;">
<p style="margin:0;font-style:italic;">"{{agent_message}}"</p>
</div>`,
    "View & Reply", "{{website_url}}/#/contact", ["customer_first_name", "ticket_number", "ticket_subject", "agent_name", "agent_message"]);

  add("EM-201", "L", "Support ticket escalated", "Escalated to management", "OPERATIONAL", "customer_service",
    "Ticket #{{ticket_number}} escalated to Operations Leadership",
    "Priority management intervention.",
    "Ticket Escalated to Operations Director",
    `<p>To expedite resolution, your ticket #{{ticket_number}} has been escalated directly to our Head of Operations.</p>`,
    "View Escalation Status", "{{website_url}}/#/contact", ["customer_first_name", "ticket_number"]);

  add("EM-202", "L", "Support ticket resolved", "Resolution reached", "TRANSACTIONAL", "customer_service",
    "Support ticket #{{ticket_number}} marked as resolved",
    "Please let us know if your issue was resolved to your satisfaction.",
    "Ticket Resolved",
    `<p>Our support team has marked ticket <strong>#{{ticket_number}}</strong> as resolved. If you need any further assistance, you may reopen this ticket at any time.</p>`,
    "Confirm Resolution", "{{website_url}}/#/contact", ["customer_first_name", "ticket_number"]);

  add("EM-203", "L", "Support ticket closed", "Ticket archived", "TRANSACTIONAL", "customer_service",
    "Support ticket #{{ticket_number}} has been closed",
    "Ticket closed. Thank you for your feedback.",
    "Ticket Closed",
    `<p>Support ticket #{{ticket_number}} is now archived. Thank you for your partnership.</p>`,
    "Visit Help Centre", "{{website_url}}/#/resources", ["customer_first_name", "ticket_number"]);

  add("EM-204", "L", "Complaint acknowledged", "Complaint received", "TRANSACTIONAL", "customer_service",
    "Complaint acknowledged — Case #{{complaint_case}}",
    "A formal investigation is underway.",
    "Complaint Formal Acknowledgement",
    `<p>We sincerely regret that your experience did not meet our high standards. Complaint <strong>#{{complaint_case}}</strong> has been assigned to our Quality Director.</p>`,
    "View Case Progress", "{{website_url}}/#/contact", ["customer_first_name", "complaint_case"]);

  add("EM-205", "L", "Complaint investigation update", "Investigation update", "OPERATIONAL", "customer_service",
    "Update on Case #{{complaint_case}} investigation",
    "Corrective action steps underway.",
    "Complaint Investigation Update",
    `<p>Our workshop audit has identified the root cause regarding case <strong>#{{complaint_case}}</strong> and corrective field action is scheduled.</p>`,
    "Review Findings", "{{website_url}}/#/contact", ["customer_first_name", "complaint_case"]);

  add("EM-206", "L", "Complaint resolution", "Remedy provided", "TRANSACTIONAL", "customer_service",
    "Resolution & settlement for Case #{{complaint_case}}",
    "Remedy and settlement proposal.",
    "Complaint Resolution Confirmed",
    `<p>We have completed corrective actions for case <strong>#{{complaint_case}}</strong>. We hope this resolution restores your confidence in our craftsmanship.</p>`,
    "Accept Resolution", "{{website_url}}/#/contact", ["customer_first_name", "complaint_case"]);

  add("EM-207", "L", "Customer satisfaction survey", "CSAT survey", "MARKETING", "customer_service",
    "How satisfied are you with {{brand_name}}?",
    "A 2-minute survey to help us serve you better.",
    "We Value Your Opinion",
    `<p>Your feedback shapes the future of our architectural engineering and customer care. Please take 2 minutes to rate your experience.</p>`,
    "Take 2-Minute Survey", "{{website_url}}/#/contact", ["customer_first_name"]);

  add("EM-208", "L", "Product review request", "Review ask", "MARKETING", "customer_service",
    "How are you enjoying your new {{product_name}}?",
    "Share a photo and review to help other homeowners.",
    "Review Your Purchase",
    `<p>Now that your <strong>{{product_name}}</strong> has settled into your home, we'd love to hear your thoughts and see photos of your space!</p>`,
    "Write a Review", "{{website_url}}/#/products", ["customer_first_name", "product_name"]);

  add("EM-209", "L", "Review published", "Review live", "TRANSACTIONAL", "marketing",
    "Your review for {{product_name}} is live!",
    "Thank you for sharing your authentic feedback.",
    "Review Published",
    `<p>Thank you! Your verified customer review for <strong>{{product_name}}</strong> is now published in our customer showcase.</p>`,
    "View Live Review", "{{website_url}}/#/products", ["customer_first_name", "product_name"]);

  add("EM-210", "L", "Review moderation notification", "Moderation notice", "OPERATIONAL", "marketing",
    "Update on your review submission",
    "Review moderation guidelines feedback.",
    "Review Moderation Update",
    `<p>Your review submission has been received and reviewed in accordance with our community guidelines.</p>`,
    "View Guidelines", "{{website_url}}/#/resources", ["customer_first_name"]);

  add("EM-211", "L", "Customer feedback acknowledgement", "Feedback logged", "TRANSACTIONAL", "customer_service",
    "Thank you for your valuable feedback",
    "Your suggestions have been shared with our product engineers.",
    "Thank You for Your Feedback",
    `<p>We appreciate the time you took to share your thoughts. Your feedback has been forwarded to our product design committee.</p>`,
    "Return to Store", "{{website_url}}/#/shop", ["customer_first_name"]);

  // --- Category M: B2B, Wholesale and Quotations (EM-212 to EM-226) ---
  add("EM-212", "M", "Business account registration", "B2B signup", "TRANSACTIONAL", "sales",
    "Corporate B2B account application received",
    "We are reviewing your commercial contractor credentials.",
    "Corporate Account Application Received",
    `<p>Thank you for applying for an Innovista Fabriconix Commercial Trade Account for <strong>{{company_name}}</strong> (Reg: {{business_registration}}).</p>`,
    "Check Application", "{{website_url}}/#/profile", ["customer_first_name", "company_name", "business_registration"]);

  add("EM-213", "M", "Business account approved", "B2B approved", "TRANSACTIONAL", "sales",
    "Welcome to Trade: Your corporate account is approved!",
    "Contractor wholesale pricing and credit terms unlocked.",
    "Corporate Trade Account Approved",
    `<p>Congratulations! <strong>{{company_name}}</strong> has been approved for our tier-1 trade discount program with {{credit_days}}-day commercial credit terms.</p>`,
    "Access Trade Portal", "{{website_url}}/#/profile", ["customer_first_name", "company_name", "credit_days"]);

  add("EM-214", "M", "Wholesale account approved", "Wholesale tier ready", "TRANSACTIONAL", "sales",
    "Wholesale profile active: Tier {{wholesale_tier}} unlocked",
    "Volume bulk discounts and CAD export unlocked.",
    "Wholesale Profile Active",
    `<p>Your wholesale profile is active. You can now download technical BIM files and view bulk container pricing.</p>`,
    "Download BIM / Price List", "{{website_url}}/#/resources", ["customer_first_name", "wholesale_tier"]);

  add("EM-215", "M", "RFQ acknowledgement", "RFQ submitted", "TRANSACTIONAL", "quotations",
    "Request for Quotation (RFQ) acknowledged — RFQ #{{rfq_number}}",
    "Our commercial estimating desk is preparing your bid.",
    "RFQ Acknowledged — #{{rfq_number}}",
    `<p>We have received your commercial tender RFQ for project <strong>{{project_title}}</strong>. An estimator has been assigned.</p>`,
    "Track RFQ Progress", "{{website_url}}/#/request-quote", ["customer_first_name", "rfq_number", "project_title"]);

  add("EM-216", "M", "Quotation submitted", "Quote ready", "TRANSACTIONAL", "quotations",
    "Your quotation {{quotation_number}} is ready for review",
    "Comprehensive architectural bill of quantities and pricing.",
    "Quotation Submission",
    `<table width="100%" cellpadding="12" style="background:#F8FAFC;border-radius:8px;margin:15px 0;">
<tr><td style="color:#64748B;">Quotation Reference</td><td><strong>{{quotation_number}}</strong></td></tr>
<tr><td style="color:#64748B;">Quotation Date</td><td>{{quotation_date}}</td></tr>
<tr><td style="color:#64748B;">Total Amount</td><td><strong>{{currency}} {{quotation_total}}</strong></td></tr>
<tr><td style="color:#64748B;">Valid Until</td><td><strong>{{quotation_expiry}}</strong></td></tr>
</table>
<p>Attached please find the full Bill of Quantities (BOQ), material specifications, and installation schedule.</p>`,
    "View & Accept Quotation", "{{website_url}}/#/profile", ["customer_first_name", "quotation_number", "quotation_date", "currency", "quotation_total", "quotation_expiry"]);

  add("EM-217", "M", "Quotation revised", "Quote revised", "TRANSACTIONAL", "quotations",
    "Revised quotation {{quotation_number}} (Rev {{revision_number}})",
    "Updated BOQ reflecting requested modifications.",
    "Quotation Revised",
    `<p>Per your project review, revision <strong>{{revision_number}}</strong> for quotation <strong>{{quotation_number}}</strong> has been updated to <strong>{{currency}} {{revised_total}}</strong>.</p>`,
    "Review Revised Quote", "{{website_url}}/#/profile", ["customer_first_name", "revision_number", "quotation_number", "currency", "revised_total"]);

  add("EM-218", "M", "Quotation expiry reminder", "Quote expiring in 3 days", "OPERATIONAL", "quotations",
    "Reminder: Quotation {{quotation_number}} expires in 3 days",
    "Lock in current raw material aluminium and glass pricing.",
    "Quotation Expiry Notice",
    `<p>Quotation <strong>{{quotation_number}}</strong> will expire on <strong>{{quotation_expiry}}</strong>. Lock in current commodity extrusion pricing before supplier tariffs adjust.</p>`,
    "Accept Quote & Lock Price", "{{website_url}}/#/profile", ["customer_first_name", "quotation_number", "quotation_expiry"]);

  add("EM-219", "M", "Quotation accepted", "Quote accepted", "TRANSACTIONAL", "sales",
    "Quotation {{quotation_number}} accepted — Contract drafting",
    "Thank you for accepting our commercial proposal.",
    "Quotation Accepted",
    `<p>We are delighted to partner with you. Quotation <strong>{{quotation_number}}</strong> has been formally accepted and site mobilization planning has begun.</p>`,
    "Download Contract Draft", "{{website_url}}/#/profile", ["customer_first_name", "quotation_number"]);

  add("EM-220", "M", "Quotation rejected", "Quote declined", "OPERATIONAL", "sales",
    "Acknowledgement: Quotation {{quotation_number}} status update",
    "We appreciate the opportunity to bid on your project.",
    "Quotation Feedback Logged",
    `<p>We acknowledge that quotation <strong>{{quotation_number}}</strong> was not accepted at this time. We would welcome any feedback regarding scope or budget.</p>`,
    "Provide Feedback", "{{website_url}}/#/contact", ["customer_first_name", "quotation_number"]);

  add("EM-221", "M", "Purchase order acknowledgement", "PO uploaded", "TRANSACTIONAL", "sales",
    "Purchase order acknowledged — PO #{{po_number}}",
    "Your purchase order has entered procurement review.",
    "Purchase Order Acknowledged",
    `<p>We have received Purchase Order <strong>#{{po_number}}</strong> from <strong>{{company_name}}</strong> for total <strong>{{currency}} {{po_amount}}</strong>.</p>`,
    "View PO Status", "{{website_url}}/#/profile", ["customer_first_name", "po_number", "company_name", "currency", "po_amount"]);

  add("EM-222", "M", "Bulk order confirmation", "Bulk order confirmed", "TRANSACTIONAL", "sales",
    "Bulk order confirmed: {{project_title}}",
    "Container allotment and extrusion runs scheduled.",
    "Bulk Order Fabrication Confirmed",
    `<p>Bulk commercial order <strong>{{order_number}}</strong> for {{unit_count}} units has been scheduled across workshop lines 1 and 3.</p>`,
    "Track Bulk Schedule", "{{website_url}}/#/track-order/{{order_number}}", ["customer_first_name", "project_title", "order_number", "unit_count"]);

  add("EM-223", "M", "Negotiated pricing approval", "Custom price approved", "TRANSACTIONAL", "sales",
    "Special negotiated pricing approved for {{company_name}}",
    "Managing director sign-off complete.",
    "Special Pricing Approved",
    `<p>Special contract rate of <strong>{{discount_percentage}}%</strong> has been applied to your corporate account.</p>`,
    "View Active Rate Card", "{{website_url}}/#/profile", ["customer_first_name", "company_name", "discount_percentage"]);

  add("EM-224", "M", "Corporate credit application", "Credit check", "OPERATIONAL", "payments",
    "Corporate credit facility application under review",
    "30-day revolving credit line underwriting.",
    "Credit Facility Under Review",
    `<p>Our credit underwriting desk is evaluating your application for a <strong>{{currency}} {{requested_credit_limit}}</strong> line of credit.</p>`,
    "Check Credit Progress", "{{website_url}}/#/profile", ["customer_first_name", "currency", "requested_credit_limit"]);

  add("EM-225", "M", "Corporate statement of account", "Monthly SOA", "TRANSACTIONAL", "payments",
    "Corporate Statement of Account — {{month_year}}",
    "Monthly ledger summary for your accounts payable desk.",
    "Monthly Statement of Account",
    `<p>Please find enclosed the monthly ledger statement for <strong>{{company_name}}</strong> for {{month_year}}. Total ledger balance due: <strong>{{currency}} {{ledger_balance}}</strong>.</p>`,
    "Download Full Ledger", "{{website_url}}/#/profile", ["customer_first_name", "company_name", "month_year", "currency", "ledger_balance"]);

  add("EM-226", "M", "Contract approval notification", "Contract approved", "TRANSACTIONAL", "sales",
    "Master commercial fabrication contract approved",
    "Bilateral signatures verified.",
    "Master Contract Signed & Executed",
    `<p>The master architectural supply and installation contract for <strong>{{project_name}}</strong> has been countersigned by both parties.</p>`,
    "Download Executed Agreement", "{{website_url}}/#/profile", ["customer_first_name", "project_name"]);

  // --- Category N: Internal Administration (EM-227 to EM-245) ---
  add("EM-227", "N", "New customer registered", "Internal: Customer signup", "ADMINISTRATIVE", "general_notifications",
    "[ADMIN] New customer registration: {{customer_full_name}}",
    "New profile created on the web platform.",
    "New Customer Registered",
    `<p>A new customer has signed up: <strong>{{customer_full_name}}</strong> (Email: {{customer_email}}, Phone: {{customer_phone}}).</p>`,
    "Open Customer Record", "{{website_url}}/#/CustomerManager", ["customer_full_name", "customer_email", "customer_phone"]);

  add("EM-228", "N", "New order received", "Internal: Order placed", "ADMINISTRATIVE", "orders",
    "[ADMIN] New order #{{order_number}} — {{currency}} {{order_total}}",
    "New retail or commercial order placed.",
    "New Order Alert: #{{order_number}}",
    `<p>Order <strong>#{{order_number}}</strong> was placed by <strong>{{customer_full_name}}</strong> for total <strong>{{currency}} {{order_total}}</strong>.</p>`,
    "Open Order Manager", "{{website_url}}/#/OrdermanageAdmin", ["order_number", "customer_full_name", "currency", "order_total"]);

  add("EM-229", "N", "New payment received", "Internal: Payment cleared", "ADMINISTRATIVE", "payments",
    "[ADMIN] Payment received: {{currency}} {{payment_amount}} (Ref: {{transaction_id}})",
    "Payment gateway capture or manual receipt logged.",
    "Payment Notification",
    `<p>Payment of <strong>{{currency}} {{payment_amount}}</strong> was recorded for order <strong>#{{order_number}}</strong> via {{payment_method}}.</p>`,
    "View Payments Ledger", "{{website_url}}/#/AdminFinance", ["currency", "payment_amount", "transaction_id", "order_number", "payment_method"]);

  add("EM-230", "N", "Payment failure alert", "Internal: Payment failed", "ADMINISTRATIVE", "payments",
    "[ALERT] Payment failure recorded on order #{{order_number}}",
    "Gateway decline requires customer follow-up.",
    "Payment Failure Alert",
    `<p>Customer <strong>{{customer_full_name}}</strong> attempted payment on order <strong>#{{order_number}}</strong> which failed with error: <em>{{error_message}}</em>.</p>`,
    "Review Failed Transaction", "{{website_url}}/#/AdminFinance", ["order_number", "customer_full_name", "error_message"]);

  add("EM-231", "N", "Low-stock alert", "Internal: Inventory threshold", "ADMINISTRATIVE", "orders",
    "[ALERT] Low stock alert: {{product_name}} ({{current_stock}} remaining)",
    "Inventory has reached reorder threshold.",
    "Low Stock Alert",
    `<p>Product <strong>{{product_name}}</strong> (SKU: {{sku}}) is down to <strong>{{current_stock}} units</strong> (Threshold: {{reorder_threshold}}).</p>`,
    "Manage Inventory", "{{website_url}}/#/ViewAllDesigns", ["product_name", "current_stock", "sku", "reorder_threshold"]);

  add("EM-232", "N", "Out-of-stock alert", "Internal: Inventory depleted", "ADMINISTRATIVE", "orders",
    "[CRITICAL] Out of stock: {{product_name}} is now depleted",
    "Item storefront status automatically switched to Backorder.",
    "Out of Stock Alert",
    `<p>Inventory for <strong>{{product_name}}</strong> is fully exhausted. Storefront checkout has transitioned to backorder mode.</p>`,
    "Update Stock", "{{website_url}}/#/ViewAllDesigns", ["product_name"]);

  add("EM-233", "N", "New supplier registration", "Internal: Supplier onboarding", "ADMINISTRATIVE", "sales",
    "[ADMIN] New supplier registration: {{supplier_name}}",
    "Hardware / glass supplier application pending verification.",
    "Supplier Application Pending",
    `<p>Supplier <strong>{{supplier_name}}</strong> has submitted compliance documents for architectural raw material provisioning.</p>`,
    "Review Supplier Documents", "{{website_url}}/#/AdminGovernance", ["supplier_name"]);

  add("EM-234", "N", "New customer complaint", "Internal: Complaint logged", "ADMINISTRATIVE", "customer_service",
    "[PRIORITY] New complaint logged — Case #{{complaint_case}}",
    "Customer complaint requires rapid response.",
    "Customer Complaint Escalation",
    `<p>Customer <strong>{{customer_full_name}}</strong> filed complaint #{{complaint_case}} concerning order #{{order_number}}: <em>{{complaint_summary}}</em>.</p>`,
    "View Complaint", "{{website_url}}/#/AdminFeedback", ["complaint_case", "customer_full_name", "order_number", "complaint_summary"]);

  add("EM-235", "N", "New return request", "Internal: RMA submitted", "ADMINISTRATIVE", "orders",
    "[ADMIN] New return request: RMA #{{rma_number}}",
    "Customer requested return on order #{{order_number}}.",
    "New Return Request",
    `<p>Return request RMA <strong>#{{rma_number}}</strong> was submitted for item <strong>{{product_name}}</strong> (Reason: {{return_reason}}).</p>`,
    "Process RMA", "{{website_url}}/#/AdminLifecycle", ["rma_number", "order_number", "product_name", "return_reason"]);

  add("EM-236", "N", "New refund request", "Internal: Refund submitted", "ADMINISTRATIVE", "payments",
    "[ADMIN] Refund request pending approval: {{currency}} {{refund_amount}}",
    "Authorizing finance approval needed.",
    "Refund Request Pending Approval",
    `<p>A refund of <strong>{{currency}} {{refund_amount}}</strong> for order #{{order_number}} awaits administrative approval.</p>`,
    "Review Refund", "{{website_url}}/#/AdminFinance", ["currency", "refund_amount", "order_number"]);

  add("EM-237", "N", "New warranty claim", "Internal: Warranty filed", "ADMINISTRATIVE", "warranty",
    "[ADMIN] New warranty claim #{{claim_number}} filed",
    "Customer submitted defect documentation.",
    "Warranty Claim Filed",
    `<p>Customer <strong>{{customer_full_name}}</strong> submitted warranty claim #{{claim_number}} for <strong>{{product_name}}</strong>.</p>`,
    "Open Claim Console", "{{website_url}}/#/AdminLifecycle", ["claim_number", "customer_full_name", "product_name"]);

  add("EM-238", "N", "New quotation request", "Internal: RFQ submitted", "ADMINISTRATIVE", "quotations",
    "[ADMIN] New RFQ received: {{project_title}} (#{{rfq_number}})",
    "Commercial architectural inquiry ready for estimating.",
    "New RFQ Inbound",
    `<p>A new quotation request <strong>#{{rfq_number}}</strong> was received from <strong>{{customer_full_name}}</strong> for project <em>{{project_title}}</em>.</p>`,
    "Open Estimating Queue", "{{website_url}}/#/AdminApprovals", ["project_title", "rfq_number", "customer_full_name"]);

  add("EM-239", "N", "Overdue order alert", "Internal: Production delay", "ADMINISTRATIVE", "orders",
    "[ALERT] Overdue fabrication alert: Order #{{order_number}}",
    "Order has exceeded target lead time.",
    "Overdue Fabrication Alert",
    `<p>Order <strong>#{{order_number}}</strong> is past its scheduled dispatch date by {{days_overdue}} days.</p>`,
    "Expedite Order", "{{website_url}}/#/OrdermanageAdmin", ["order_number", "days_overdue"]);

  add("EM-240", "N", "Campaign budget threshold alert", "Internal: Ad spend cap", "ADMINISTRATIVE", "marketing",
    "[ALERT] Campaign {{campaign_name}} reached 90% budget cap",
    "Review ad performance and spend limit.",
    "Campaign Budget Cap Warning",
    `<p>Campaign <strong>{{campaign_name}}</strong> has consumed 90% of its allocation (Spend: {{currency}} {{current_spend}} / {{currency}} {{budget_cap}}).</p>`,
    "Manage Campaigns", "{{website_url}}/#/PageAdsAdmin", ["campaign_name", "currency", "current_spend", "budget_cap"]);

  add("EM-241", "N", "Promotion inventory exhausted", "Internal: Promo cap reached", "ADMINISTRATIVE", "marketing",
    "[NOTICE] Promotional coupon {{coupon_code}} fully redeemed",
    "Redemption quota reached limit.",
    "Coupon Quota Exhausted",
    `<p>Coupon <strong>{{coupon_code}}</strong> has reached its maximum quota of {{max_redemptions}} redemptions and is now deactivated.</p>`,
    "Review Coupon Stats", "{{website_url}}/#/AdminCommerce", ["coupon_code", "max_redemptions"]);

  add("EM-242", "N", "Email delivery failure notification", "Internal: Bounce alert", "ADMINISTRATIVE", "general_notifications",
    "[SYSTEM] Transient email delivery failure for recipient {{recipient_email}}",
    "Automated retry queue active.",
    "Delivery Failure Notification",
    `<p>Delivery of template <strong>{{template_id}}</strong> to <strong>{{recipient_email}}</strong> failed (Status: {{bounce_type}}, Attempt {{attempt_count}}/5).</p>`,
    "View Email Queue", "{{website_url}}/#/AdminEmails", ["recipient_email", "template_id", "bounce_type", "attempt_count"]);

  add("EM-243", "N", "Daily sales summary", "Internal: Daily digest", "ADMINISTRATIVE", "sales",
    "[REPORT] Daily Sales Summary: {{date}} ({{currency}} {{total_revenue}})",
    "Executive digest of orders, payments and inquiries.",
    "Daily Commercial Summary — {{date}}",
    `<table width="100%" cellpadding="8" style="background:#F8FAFC;border-radius:6px;margin:15px 0;">
<tr><td style="color:#64748B;">Total Revenue</td><td><strong>{{currency}} {{total_revenue}}</strong></td></tr>
<tr><td style="color:#64748B;">New Orders</td><td><strong>{{order_count}}</strong></td></tr>
<tr><td style="color:#64748B;">New RFQs</td><td><strong>{{rfq_count}}</strong></td></tr>
<tr><td style="color:#64748B;">Payments Captured</td><td><strong>{{currency}} {{payments_captured}}</strong></td></tr>
</table>`,
    "Open Executive Dashboard", "{{website_url}}/#/admin-home", ["date", "currency", "total_revenue", "order_count", "rfq_count", "payments_captured"]);

  add("EM-244", "N", "Weekly sales report", "Internal: Weekly digest", "ADMINISTRATIVE", "sales",
    "[REPORT] Weekly Executive Briefing: Week {{week_number}}",
    "Weekly commercial throughput and workshop pipeline.",
    "Weekly Commercial Executive Briefing",
    `<p>Weekly revenue reached <strong>{{currency}} {{weekly_revenue}}</strong> with {{completed_projects}} installations successfully commissioned.</p>`,
    "View Weekly Analytics", "{{website_url}}/#/AdminCommerce", ["week_number", "currency", "weekly_revenue", "completed_projects"]);

  add("EM-245", "N", "Monthly management report", "Internal: Monthly board report", "ADMINISTRATIVE", "sales",
    "[REPORT] Monthly Management Report: {{month_year}}",
    "Complete operational, financial and CRM review.",
    "Monthly Management & Operations Report",
    `<p>Please find the monthly board overview for {{month_year}}. Operational margin: <strong>{{gross_margin}}%</strong>, CSAT rating: <strong>{{csat_score}}/5.0</strong>.</p>`,
    "Download Board Deck", "{{website_url}}/#/admin-home", ["month_year", "gross_margin", "csat_score"]);

  return templates;
}

export const MASTER_EMAIL_TEMPLATES = buildMasterTemplates();

/**
 * 20 Reusable Email UI Components Generators (Section 05 of Specification)
 */
export const EmailComponents = {
  brandHeader: (logoUrl: string, brandName: string, websiteUrl: string) => `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FFFFFF;">
  <tr>
    <td align="center" style="padding:28px 20px 24px;">
      <a href="${websiteUrl}" target="_blank" style="text-decoration:none;display:inline-block;">
        <img src="${logoUrl}" alt="${brandName}" width="160" style="display:block;border:0;outline:none;max-width:180px;height:auto;" />
      </a>
    </td>
  </tr>
</table>`,

  accentLine: (color = "#00A68D") => `
<div style="height:4px;background:${color};width:100%;font-size:1px;line-height:1px;">&nbsp;</div>`,

  heroBanner: (imageUrl: string, title: string, subtitle: string, ctaText?: string, ctaUrl?: string) => `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;border-radius:10px;overflow:hidden;background:#0e4b5d;">
  <tr>
    <td style="padding:0;">
      <img src="${imageUrl}" alt="${title}" width="600" style="width:100%;max-width:600px;display:block;height:auto;border:0;" />
    </td>
  </tr>
  <tr>
    <td style="padding:24px;text-align:center;color:#FFFFFF;background:linear-gradient(180deg,#0e4b5d 0%,#09333f 100%);">
      <h2 style="margin:0 0 8px;color:#FFFFFF;font-size:22px;line-height:1.3;">${title}</h2>
      <p style="margin:0 0 16px;color:#D1E7E5;font-size:14px;line-height:1.5;">${subtitle}</p>
      ${ctaText && ctaUrl ? `<a href="${ctaUrl}" style="display:inline-block;padding:12px 24px;background:#00C4A7;color:#0e4b5d;text-decoration:none;border-radius:6px;font-weight:700;font-size:14px;">${ctaText}</a>` : ""}
    </td>
  </tr>
</table>`,

  orderSummaryTable: (items: Array<{ name: string; qty: number; price: string; image?: string; subtotal?: string }>) => `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;border-collapse:collapse;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
  <thead>
    <tr style="background:#F8FAFC;border-bottom:1px solid #E2E8F0;">
      <th align="left" style="padding:12px 14px;font-size:12px;font-weight:700;color:#64748B;text-transform:uppercase;">Item</th>
      <th align="center" style="padding:12px 14px;font-size:12px;font-weight:700;color:#64748B;text-transform:uppercase;">Qty</th>
      <th align="right" style="padding:12px 14px;font-size:12px;font-weight:700;color:#64748B;text-transform:uppercase;">Price</th>
      <th align="right" style="padding:12px 14px;font-size:12px;font-weight:700;color:#64748B;text-transform:uppercase;">Total</th>
    </tr>
  </thead>
  <tbody>
    ${items
      .map(
        (it) => `
    <tr style="border-bottom:1px solid #F1F5F9;">
      <td style="padding:12px 14px;font-size:14px;color:#1E293B;">
        <table role="presentation" cellspacing="0" cellpadding="0">
          <tr>
            ${it.image ? `<td style="padding-right:10px;"><img src="${it.image}" alt="" width="48" height="48" style="display:block;border-radius:6px;object-fit:cover;border:1px solid #E2E8F0;" /></td>` : ""}
            <td style="font-size:14px;font-weight:600;color:#0F172A;">${it.name}</td>
          </tr>
        </table>
      </td>
      <td align="center" style="padding:12px 14px;font-size:14px;color:#475569;">${it.qty}</td>
      <td align="right" style="padding:12px 14px;font-size:14px;color:#475569;">${it.price}</td>
      <td align="right" style="padding:12px 14px;font-size:14px;font-weight:600;color:#0F172A;">${it.subtotal || it.price}</td>
    </tr>`
      )
      .join("")}
  </tbody>
</table>`,

  paymentSummaryCard: (subtotal: string, shipping: string, tax: string, total: string, discount?: string) => `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:16px 0;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;">
  <tr>
    <td style="padding:6px 0;font-size:14px;color:#64748B;">Subtotal</td>
    <td align="right" style="padding:6px 0;font-size:14px;font-weight:600;color:#1E293B;">${subtotal}</td>
  </tr>
  <tr>
    <td style="padding:6px 0;font-size:14px;color:#64748B;">Shipping & Logistics</td>
    <td align="right" style="padding:6px 0;font-size:14px;font-weight:600;color:#1E293B;">${shipping}</td>
  </tr>
  <tr>
    <td style="padding:6px 0;font-size:14px;color:#64748B;">Taxes (VAT / SVAT)</td>
    <td align="right" style="padding:6px 0;font-size:14px;font-weight:600;color:#1E293B;">${tax}</td>
  </tr>
  ${
    discount
      ? `<tr>
    <td style="padding:6px 0;font-size:14px;color:#047857;">Promotional Discount</td>
    <td align="right" style="padding:6px 0;font-size:14px;font-weight:700;color:#047857;">-${discount}</td>
  </tr>`
      : ""
  }
  <tr>
    <td colspan="2" style="border-top:1px solid #CBD5E1;padding-top:10px;margin-top:6px;"></td>
  </tr>
  <tr>
    <td style="padding:6px 0;font-size:16px;font-weight:700;color:#0F172A;">Total Paid / Due</td>
    <td align="right" style="padding:6px 0;font-size:18px;font-weight:800;color:#0e4b5d;">${total}</td>
  </tr>
</table>`,

  discountVoucherCard: (code: string, discount: string, expiry: string, minSpend?: string) => `
<div style="text-align:center;background:#FFF7ED;border:2px dashed #EA580C;padding:22px;border-radius:10px;margin:20px 0;">
  <p style="margin:0 0 4px;font-size:13px;font-weight:700;color:#EA580C;letter-spacing:1px;text-transform:uppercase;">Exclusive Reward</p>
  <h2 style="margin:0 0 10px;font-size:28px;font-weight:800;color:#C2410C;">${discount} OFF</h2>
  <div style="background:#FFFFFF;border:1px solid #FDBA74;padding:10px 20px;font-size:22px;font-weight:800;letter-spacing:4px;color:#9A3412;display:inline-block;border-radius:6px;box-shadow:0 2px 4px rgba(0,0,0,0.05);">${code}</div>
  ${minSpend ? `<p style="margin:10px 0 2px;font-size:13px;color:#78350F;">Minimum order value: ${minSpend}</p>` : ""}
  <p style="margin:4px 0 0;font-size:12px;color:#9A3412;">Expires on ${expiry}</p>
</div>`,

  freeDeliveryCard: (minOrder: string, expiry: string) => `
<div style="text-align:center;padding:20px;background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;margin:20px 0;">
  <span style="font-size:26px;">🚚</span>
  <h3 style="color:#047857;margin:6px 0 4px;font-size:20px;font-weight:800;">COMPLIMENTARY SITE DELIVERY</h3>
  <p style="margin:0;font-size:14px;color:#065F46;">Enjoy zero delivery fees on orders over <strong>${minOrder}</strong>.</p>
  <p style="margin:6px 0 0;font-size:12px;color:#047857;">Valid through ${expiry}</p>
</div>`,

  giftBoxCard: (giftName: string, imageUrl: string, expiry: string) => `
<div style="text-align:center;padding:22px;background:#FAF5FF;border:1px solid #E9D5FF;border-radius:12px;margin:20px 0;">
  <img src="${imageUrl}" alt="${giftName}" width="140" style="max-width:140px;height:auto;margin-bottom:10px;" />
  <h3 style="margin:0 0 6px;color:#6B21A8;font-size:20px;">${giftName}</h3>
  <p style="margin:0 0 10px;font-size:14px;color:#4C1D95;">You have unlocked a certified architectural accessory reward.</p>
  <p style="margin:0;font-size:12px;color:#7E22CE;">Claim before ${expiry}</p>
</div>`,

  shippingTimeline: (currentStep: 1 | 2 | 3 | 4) => {
    const steps = [
      { label: "Order Placed", step: 1 },
      { label: "Fabrication", step: 2 },
      { label: "Dispatched", step: 3 },
      { label: "Delivered", step: 4 },
    ];
    return `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:24px 0 20px;">
  <tr>
    ${steps
      .map((s, idx) => {
        const isDone = s.step <= currentStep;
        return `
      <td align="center" style="width:25%;vertical-align:top;">
        <div style="width:28px;height:28px;border-radius:999px;background:${isDone ? "#00A68D" : "#E2E8F0"};color:${isDone ? "#FFF" : "#64748B"};line-height:28px;font-weight:bold;font-size:13px;display:inline-block;text-align:center;">
          ${isDone ? "✓" : idx + 1}
        </div>
        <div style="font-size:12px;font-weight:${isDone ? "700" : "500"};color:${isDone ? "#0e4b5d" : "#94A3B8"};margin-top:6px;">
          ${s.label}
        </div>
      </td>`;
      })
      .join("")}
  </tr>
</table>`;
  },

  warrantyCertificateCard: (certNo: string, product: string, start: string, expiry: string, coverage: string) => `
<div style="background:#F8FAFC;border:2px solid #00A68D;border-radius:10px;padding:20px;margin:20px 0;">
  <div style="display:flex;justify-content:space-between;border-bottom:1px solid #CBD5E1;padding-bottom:10px;margin-bottom:12px;">
    <strong style="color:#0e4b5d;font-size:16px;">Structural Warranty Certificate</strong>
    <span style="color:#00A68D;font-weight:bold;font-size:14px;">#${certNo}</span>
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="4" style="font-size:14px;">
    <tr><td style="color:#64748B;width:35%;">Covered Asset</td><td><strong>${product}</strong></td></tr>
    <tr><td style="color:#64748B;">Activation</td><td>${start}</td></tr>
    <tr><td style="color:#64748B;">Expiry Date</td><td><strong style="color:#047857;">${expiry}</strong></td></tr>
    <tr><td style="color:#64748B;">Scope</td><td>${coverage}</td></tr>
  </table>
</div>`,

  maintenanceAppointmentCard: (technician: string, date: string, time: string, scope: string) => `
<div style="background:#F0FDF4;border:1px solid #86EFAC;border-radius:8px;padding:18px;margin:20px 0;">
  <h4 style="margin:0 0 8px;color:#15803D;font-size:16px;">Scheduled Maintenance Appointment</h4>
  <p style="margin:4px 0;font-size:14px;"><strong>Technician:</strong> ${technician}</p>
  <p style="margin:4px 0;font-size:14px;"><strong>Date & Time:</strong> ${date} at ${time}</p>
  <p style="margin:4px 0;font-size:14px;"><strong>Scope:</strong> ${scope}</p>
</div>`,

  productReviewRequest: (productName: string, productUrl: string) => `
<div style="text-align:center;background:#F8FAFC;border:1px solid #E2E8F0;padding:22px;border-radius:10px;margin:20px 0;">
  <h3 style="margin:0 0 6px;color:#0F172A;font-size:18px;">How would you rate ${productName}?</h3>
  <div style="font-size:28px;letter-spacing:6px;color:#F59E0B;margin:10px 0;">★★★★★</div>
  <p style="margin:0 0 14px;font-size:13px;color:#64748B;">Your feedback guides other architects and homeowners.</p>
  <a href="${productUrl}" style="display:inline-block;padding:10px 20px;background:#0e4b5d;color:#FFF;text-decoration:none;border-radius:6px;font-size:13px;font-weight:700;">Rate & Review</a>
</div>`,

  departmentSignature: (dept: DepartmentSignature, brand = DEFAULT_BRAND_CONFIG) => `
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;">
  <tr>
    <td style="padding-right:15px;border-right:2px solid ${brand.brandPrimaryColor};vertical-align:middle;">
      <img src="${brand.companyLogoUrl}" width="90" alt="${brand.brandName}" style="display:block;max-width:90px;" />
    </td>
    <td style="padding-left:15px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#334155;">
      <strong style="font-size:15px;color:#0F172A;">${dept.signatureName}</strong><br />
      ${dept.departmentName}<br />
      <strong>${brand.companyLegalName}</strong><br />
      Email: <a href="mailto:${dept.senderAddress}" style="color:${brand.brandPrimaryColor};">${dept.senderAddress}</a><br />
      Telephone: ${dept.phone} &nbsp;|&nbsp; Hours: ${dept.supportHours}
    </td>
  </tr>
</table>`,

  employeeSignature: (employee: { name: string; title: string; email: string; phone: string; department: string }, brand = DEFAULT_BRAND_CONFIG) => `
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:20px;">
  <tr>
    <td style="padding-right:15px;border-right:2px solid ${brand.brandPrimaryColor};vertical-align:middle;">
      <img src="${brand.companyLogoUrl}" width="90" alt="${brand.brandName}" style="display:block;max-width:90px;" />
    </td>
    <td style="padding-left:15px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.6;color:#334155;">
      <strong style="font-size:15px;color:#0F172A;">${employee.name}</strong><br />
      ${employee.title} &bull; ${employee.department}<br />
      <strong>${brand.companyLegalName}</strong><br />
      Direct Email: <a href="mailto:${employee.email}" style="color:${brand.brandPrimaryColor};">${employee.email}</a><br />
      Mobile: ${employee.phone} &bull; Web: <a href="${brand.websiteUrl}" style="color:${brand.brandPrimaryColor};">${brand.websiteDomain}</a>
    </td>
  </tr>
</table>`,

  supportBar: (brand = DEFAULT_BRAND_CONFIG) => `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F8FAFC;border-top:1px solid #E2E8F0;border-bottom:1px solid #E2E8F0;">
  <tr>
    <td align="center" style="padding:18px 12px;font-size:13px;line-height:1.8;color:#475569;">
      Need assistance with your architectural project?<br />
      <a href="${brand.customerSupportUrl}" style="color:${brand.brandPrimaryColor};font-weight:700;text-decoration:none;">Contact Support</a>
      &nbsp;&bull;&nbsp;
      <a href="${brand.whatsappUrl}" style="color:${brand.brandPrimaryColor};font-weight:700;text-decoration:none;">WhatsApp Direct</a>
      &nbsp;&bull;&nbsp;
      <a href="${brand.helpCenterUrl}" style="color:${brand.brandPrimaryColor};font-weight:700;text-decoration:none;">Help Centre & FAQ</a>
    </td>
  </tr>
</table>`,

  legalFooter: (brand = DEFAULT_BRAND_CONFIG, isMarketing = false) => `
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#111827;color:#D1D5DB;font-size:12px;line-height:1.8;">
  <tr>
    <td align="center" style="padding:28px 20px;">
      <strong style="color:#FFFFFF;font-size:13px;">${brand.companyLegalName}</strong><br />
      ${brand.companyAddress}<br />
      Business Reg: ${brand.companyRegistrationNumber}<br /><br />
      <a href="${brand.websiteUrl}" style="color:#94A3B8;text-decoration:none;">Visit Website</a>
      &nbsp;&bull;&nbsp;
      <a href="${brand.privacyPolicyUrl}" style="color:#94A3B8;text-decoration:none;">Privacy Policy</a>
      &nbsp;&bull;&nbsp;
      <a href="${brand.emailPreferencesUrl}" style="color:#94A3B8;text-decoration:none;">Email Preferences</a>
      ${
        isMarketing
          ? `<br /><br /><span style="color:#64748B;">You received this promotional message because you opted in to ${brand.brandName} updates. <a href="${brand.unsubscribeUrl}" style="color:#94A3B8;text-decoration:underline;">Unsubscribe here</a>.</span>`
          : ""
      }
      <br /><br />
      &copy; ${new Date().getFullYear()} ${brand.brandName}. All rights reserved.
    </td>
  </tr>
</table>`,
};

/**
 * Master Responsive HTML Email Renderer
 * Merges master responsive table-based framework with template parameters and dynamic variables.
 */
export function renderMasterHtmlEmail(
  template: MasterEmailTemplate,
  variables: Record<string, string | number> = {},
  customBrand?: Partial<MasterEmailBrandConfig>
): { subject: string; preheader: string; html: string; text: string } {
  const brand: MasterEmailBrandConfig = { ...DEFAULT_BRAND_CONFIG, ...customBrand };
  const dept = DEPARTMENT_SIGNATURES[template.departmentKey] || DEPARTMENT_SIGNATURES.general_notifications;

  const replaceTokens = (str: string) => {
    let out = str;
    // Inject brand tokens first
    out = out.replace(/\{\{brand_name\}\}/g, brand.brandName);
    out = out.replace(/\{\{brand_primary_color\}\}/g, brand.brandPrimaryColor);
    out = out.replace(/\{\{website_url\}\}/g, brand.websiteUrl);
    out = out.replace(/\{\{support_email\}\}/g, brand.supportEmail);
    out = out.replace(/\{\{support_phone\}\}/g, brand.supportPhone);
    out = out.replace(/\{\{company_legal_name\}\}/g, brand.companyLegalName);

    // Inject variable tokens
    for (const [k, v] of Object.entries(variables)) {
      const reg = new RegExp(`\\{\\{${k}\\}\\}`, "g");
      out = out.replace(reg, String(v));
    }
    // Replace remaining unmatched {{var}} with default sensible text or blank
    out = out.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_match, p1) => {
      if (p1.includes("currency")) return "LKR";
      if (p1.includes("first_name")) return "Valued Client";
      return "";
    });
    return out;
  };

  const renderedSubject = replaceTokens(template.subject);
  const renderedPreheader = replaceTokens(template.preheader);
  const renderedHeading = replaceTokens(template.heading);
  const renderedBody = replaceTokens(template.bodyHtml);
  const renderedCtaText = replaceTokens(template.ctaText);
  const renderedCtaUrl = replaceTokens(template.ctaUrl);

  const isMarketing = template.type === "MARKETING";

  const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>${renderedSubject}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    img { -ms-interpolation-mode: bicubic; border: 0; outline: none; text-decoration: none; }
    table { border-collapse: collapse !important; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #F4F6F8; }
    @media screen and (max-width: 600px) {
      .email-container { width: 100% !important; max-width: 100% !important; border-radius: 0 !important; }
      .mobile-padding { padding-left: 18px !important; padding-right: 18px !important; }
      .mobile-stack { display: block !important; width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#F4F6F8;font-family:Arial,Helvetica,sans-serif;color:#222222;">
  <!-- Hidden Preheader -->
  <div style="display:none;font-size:1px;color:#F4F6F8;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${renderedPreheader} &zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;
  </div>

  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F6F8;">
    <tr>
      <td align="center" style="padding:24px 12px;">
        <table role="presentation" class="email-container" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;background:#FFFFFF;border-radius:12px;overflow:hidden;box-shadow:0 4px 16px rgba(0,0,0,0.06);border:1px solid #E2E8F0;">
          <!-- Brand Logo Header -->
          <tr>
            <td>
              ${EmailComponents.brandHeader(brand.companyLogoUrl, brand.brandName, brand.websiteUrl)}
            </td>
          </tr>
          <!-- Accent Line -->
          <tr>
            <td>
              ${EmailComponents.accentLine(brand.brandPrimaryColor)}
            </td>
          </tr>
          <!-- Email Title & Heading -->
          <tr>
            <td class="mobile-padding" style="padding:28px 30px 10px;">
              <h1 style="margin:0;color:#0e4b5d;font-size:24px;line-height:1.3;font-family:Arial,Helvetica,sans-serif;font-weight:800;">
                ${renderedHeading}
              </h1>
            </td>
          </tr>
          <!-- Email Body Content -->
          <tr>
            <td class="mobile-padding" style="padding:15px 30px 20px;font-size:15px;line-height:1.7;color:#334155;font-family:Arial,Helvetica,sans-serif;">
              <p style="margin:0 0 16px;">Dear ${variables.customer_first_name || "Valued Client"},</p>
              ${renderedBody}
            </td>
          </tr>
          <!-- Call-To-Action Button -->
          ${
            renderedCtaText && renderedCtaUrl
              ? `<tr>
            <td align="center" class="mobile-padding" style="padding:8px 30px 28px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="border-radius:6px;background:${brand.brandPrimaryColor};">
                    <a href="${renderedCtaUrl}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:6px;">
                      ${renderedCtaText}
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>`
              : ""
          }
          <!-- Department Signature -->
          <tr>
            <td class="mobile-padding" style="padding:10px 30px 24px;border-top:1px solid #F1F5F9;">
              <p style="margin:0 0 8px;font-size:14px;color:#64748B;">Kind regards,</p>
              ${EmailComponents.departmentSignature(dept, brand)}
            </td>
          </tr>
          <!-- Help & Support Links -->
          <tr>
            <td>
              ${EmailComponents.supportBar(brand)}
            </td>
          </tr>
          <!-- Legal Disclosures & Unsubscribe Footer -->
          <tr>
            <td>
              ${EmailComponents.legalFooter(brand, isMarketing)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const renderedText = `${renderedHeading}\n\nDear ${variables.customer_first_name || "Valued Client"},\n\n${template.bodyText}\n\n${renderedCtaText ? `${renderedCtaText}: ${renderedCtaUrl}\n\n` : ""}Kind regards,\n${dept.signatureName}\n${brand.companyLegalName}\n${dept.senderAddress} | ${dept.phone}`;

  return {
    subject: renderedSubject,
    preheader: renderedPreheader,
    html: fullHtml,
    text: renderedText,
  };
}
