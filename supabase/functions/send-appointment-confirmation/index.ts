// @ts-nocheck
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const RESEND_URL = "https://api.resend.com/emails";
const DEFAULT_BARBERSHOP_NAME = "Premium Barber";
const DEFAULT_BARBERSHOP_ADDRESS = "Address not available";
const DEFAULT_BARBERSHOP_PHONE = "Phone not available";

function formatDateTime(isoDate: string) {
  const date = new Date(isoDate);
  const formatter = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "numeric",
    minute: "numeric",
    hour12: true
  });
  return formatter.format(date).replace(/, /g, " at ");
}

function buildEmailHtml(data: {
  clientName: string;
  serviceName: string;
  servicePrice: number;
  scheduledAt: string;
  barberName: string;
  barbershopName: string;
  barbershopAddress: string;
  barbershopPhone: string;
  cancellationUrl: string;
}) {
  const formattedDate = formatDateTime(data.scheduledAt);

  return `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Appointment confirmation - ${data.barbershopName}</title>
  </head>
  <body style="margin:0;padding:0;background:#1a1a1a;color:#f1e8d3;font-family:Arial,sans-serif;">
    <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
      <tr>
        <td align="center" style="padding:24px;">
          <table width="600" cellpadding="0" cellspacing="0" role="presentation" style="background:#121212;border:1px solid #333;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:32px;text-align:center;background:#0f0f0f;">
                <h1 style="margin:0;font-size:28px;color:#C8A96E;">${data.barbershopName}</h1>
                <p style="margin:8px 0 0;color:#f1e8d3;font-size:16px;">Your appointment confirmation</p>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <p style="margin:0 0 12px;color:#f1e8d3;font-size:16px;">Hola <strong>${data.clientName}</strong>,</p>
                <p style="margin:0 0 24px;color:#ccc;font-size:15px;line-height:1.6;">Your appointment has been booked successfully. Here are the details:</p>

                <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;">
                  <tr>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#f1e8d3;">Service</td>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#C8A96E;text-align:right;">${data.serviceName}</td>
                  </tr>
                  <tr>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#f1e8d3;">Price</td>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#C8A96E;text-align:right;">$${data.servicePrice.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#f1e8d3;">Date & time</td>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#C8A96E;text-align:right;">${formattedDate}</td>
                  </tr>
                  <tr>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#f1e8d3;">Barber</td>
                    <td style="padding:14px 0;border-bottom:1px solid #2a2a2a;color:#C8A96E;text-align:right;">${data.barberName}</td>
                  </tr>
                  <tr>
                    <td style="padding:14px 0;color:#f1e8d3;">Location</td>
                    <td style="padding:14px 0;color:#C8A96E;text-align:right;">${data.barbershopAddress}</td>
                  </tr>
                </table>

                <div style="margin-top:28px;padding:24px;background:#151515;border:1px solid #222;border-radius:12px;">
                  <p style="margin:0;color:#f1e8d3;font-size:15px;line-height:1.6;">Thank you for choosing <strong>${data.barbershopName}</strong>. If you need to cancel, please call us at <strong>${data.barbershopPhone}</strong>.</p>
                </div>
                <div style="text-align:center; margin-top:24px;">
                  <a href="${data.cancellationUrl}" style="display:inline-block;margin-top:24px;padding:12px 24px;background:#1a1a1a;color:#C8A96E;border:1px solid #C8A96E;border-radius:8px;text-decoration:none;font-size:14px;">Cancel my appointment</a>
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:24px;text-align:center;background:#0f0f0f;color:#777;font-size:13px;">
                <p style="margin:0;">${data.barbershopName} • Automatic confirmation email</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers: { "Content-Type": "application/json" } });
  }

  try {
    const requestBody = await req.json();
    const appointmentId = requestBody?.appointment_id;

    if (!appointmentId) {
      return new Response(JSON.stringify({ error: "Missing appointment_id" }), { status: 400, headers: { "Content-Type": "application/json" } });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    const FRONTEND_URL = Deno.env.get("FRONTEND_URL") || "https://YOUR_VERCEL_URL";

    if (!supabaseUrl || !supabaseKey || !resendApiKey) {
      return new Response(JSON.stringify({ error: "Missing required environment variables" }), { status: 500, headers: { "Content-Type": "application/json" } });
    }

    const appointmentRes = await fetch(`${supabaseUrl}/rest/v1/appointments?id=eq.${appointmentId}&select=guest_customer_id,service_id,appointment_date,appointment_time,barber_id,cancellation_token`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`
      }
    });

    const appointmentJson = await appointmentRes.json();
    const appointmentData = Array.isArray(appointmentJson) ? appointmentJson[0] : appointmentJson;
    if (!appointmentData) {
      return new Response(JSON.stringify({ error: "Appointment not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    }

    const configRes = await fetch(`${supabaseUrl}/rest/v1/barbershop_config?select=name,address,phone&limit=1`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${supabaseKey}`
      }
    });

    const configJson = await configRes.json();
    const config = Array.isArray(configJson) ? configJson[0] : configJson;
    const barbershopName = config?.name || DEFAULT_BARBERSHOP_NAME;
    const barbershopAddress = config?.address || DEFAULT_BARBERSHOP_ADDRESS;
    const barbershopPhone = config?.phone || DEFAULT_BARBERSHOP_PHONE;

    const [guestJson, serviceJson, barberJson] = await Promise.all([
      fetch(`${supabaseUrl}/rest/v1/guest_customers?id=eq.${appointmentData.guest_customer_id}&select=name,email`, {
        headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }
      }).then((res) => res.json()),
      fetch(`${supabaseUrl}/rest/v1/services?id=eq.${appointmentData.service_id}&select=name,price`, {
        headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }
      }).then((res) => res.json()),
      fetch(`${supabaseUrl}/rest/v1/barbers?id=eq.${appointmentData.barber_id}&select=name`, {
        headers: { apikey: supabaseKey, Authorization: `Bearer ${supabaseKey}` }
      }).then((res) => res.json())
    ]);

    const guest = Array.isArray(guestJson) ? guestJson[0] : guestJson;
    const service = Array.isArray(serviceJson) ? serviceJson[0] : serviceJson;
    const barber = Array.isArray(barberJson) ? barberJson[0] : barberJson;

    if (!guest || !guest.email || !service || !barber) {
      return new Response(JSON.stringify({ error: "Incomplete appointment data" }), { status: 500, headers: { "Content-Type": "application/json" } });
    }

    const cancelUrl = `${FRONTEND_URL.replace(/\/$/, "")}/cancelar-cita?token=${encodeURIComponent(appointmentData.cancellation_token)}`;

    const html = buildEmailHtml({
      clientName: guest.name,
      serviceName: service.name,
      servicePrice: Number(service.price ?? 0),
      scheduledAt: `${appointmentData.appointment_date}T${appointmentData.appointment_time}`,
      barberName: barber.name,
      barbershopName,
      barbershopAddress,
      barbershopPhone,
      cancellationUrl: cancelUrl
    });

    const resendResponse = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`
      },
      body: JSON.stringify({
        from: `${barbershopName} <onboarding@resend.dev>`, 
        to: 'eryallanospe@ittepic.edu.mx',
        subject: `Appointment confirmed at ${barbershopName}`,
        html
      })
    });

    const resendJson = await resendResponse.json();
    if (!resendResponse.ok) {
      console.error("Resend error:", resendJson);
      return new Response(JSON.stringify({ error: "Failed to send email" }), { status: 502, headers: { "Content-Type": "application/json" } });
    }

    return new Response(JSON.stringify({ success: true, message: "Email sent", resend: resendJson }), { headers: { "Content-Type": "application/json" }, status: 200 });
  } catch (error) {
    console.error("Function error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { "Content-Type": "application/json" } });
  }
});
