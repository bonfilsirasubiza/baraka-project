-- SuperAdmin platform settings: business contact and social links.
INSERT INTO system_settings(key,value,description) VALUES
 ('business_email','','Email shown on invoices and the website'),
 ('whatsapp_number','','WhatsApp number in the +2507XXXXXXXX format (empty = use business phone)'),
 ('social_facebook','','Facebook page link'),
 ('social_instagram','','Instagram page link'),
 ('social_x','','X (Twitter) page link'),
 ('social_youtube','','YouTube page link')
ON CONFLICT(key) DO NOTHING;
