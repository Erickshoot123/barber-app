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

    console.log(`--- NOTIFICACIÓN NUEVA ---`)
    console.log(`Cliente: ${name}`)
    console.log(`Teléfono: ${phone}`)
    console.log(`Fecha/Hora: ${date} a las ${time}`)

    // Respuesta de éxito para Supabase
    return new Response(
      JSON.stringify({ message: "Datos recibidos correctamente", customer: name }),
      { headers: { "Content-Type": "application/json" }, status: 200 }
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { "Content-Type": "application/json" }, status: 400 }
    )
  }
})