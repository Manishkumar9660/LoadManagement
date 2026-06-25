function escapeHtml(value = "") {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[character]);
}

export async function sendWelcomeEmail(lead, appUrl) {
  const firstName = escapeHtml(lead.name.split(/\s+/)[0]);
  const interest = escapeHtml(lead.interest);
  const trackedUrl = `${appUrl}/t/click/${lead.tracking_token}?url=${encodeURIComponent(`${appUrl}/#services`)}`;
  const pixelUrl = `${appUrl}/t/open/${lead.tracking_token}.gif`;
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#19213a">
      <div style="background:#111c4e;padding:28px;border-radius:16px 16px 0 0;color:#fff">
        <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#8ee7d4">LeadFlow</div>
        <h1 style="margin:10px 0 0">Great to meet you, ${firstName}.</h1>
      </div>
      <div style="padding:30px;border:1px solid #e6e9f2;border-top:0;border-radius:0 0 16px 16px">
        <p>Thanks for reaching out about <strong>${interest}</strong>. We received your details and a member of our team will follow up shortly.</p>
        <p>In the meantime, explore how our automation workflow can help turn every inquiry into a meaningful conversation.</p>
        <a href="${trackedUrl}" style="display:inline-block;background:#6c5ce7;color:#fff;text-decoration:none;padding:14px 22px;border-radius:9px;font-weight:bold">Explore our solutions</a>
        <p style="margin-top:28px;color:#707791;font-size:13px">This email was sent automatically after your inquiry.</p>
      </div>
      <img src="${pixelUrl}" width="1" height="1" alt="" style="display:none">
    </div>`;

  if (!process.env.RESEND_API_KEY) {
    console.log(`[email demo] Personalized email prepared for ${lead.email}`);
    return { status: "Demo sent" };
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "LeadFlow <onboarding@resend.dev>",
      to: [lead.email],
      subject: `${lead.name.split(/\s+/)[0]}, thanks for your interest in ${lead.interest}`,
      html,
    }),
  });

  if (!response.ok) {
    throw new Error(`Email provider returned ${response.status}`);
  }
  return { status: "Sent" };
}

