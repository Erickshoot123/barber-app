import { serve } from "https://deno.land/std@0.168.0/http/server.ts"

serve(async (req) => {
  try {
    // Recibimos los datos del Webhook de Supabase
    const { record } = await req.json()

    // Extraemos los datos exactos de tu tabla appointments
    const name = record.customer_name
    const phone = record.customer_phone
    const date = record.appointment_date
    const time = record.appointment_time

    console.log(`--- NEW NOTIFICATION ---`)
    console.log(`Customer: ${name}`)
    console.log(`Phone: ${phone}`)
    console.log(`Date/Time: ${date} at ${time}`)

    // Success response for Supabase
    return new Response(
      JSON.stringify({ message: "Data received successfully", customer: name }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { "Content-Type": "application/json" }, status: 400 }
    )
  }
})