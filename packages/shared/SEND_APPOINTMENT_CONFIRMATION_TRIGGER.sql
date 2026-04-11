-- Trigger function to invoke the Supabase Edge Function after inserting an appointment
CREATE OR REPLACE FUNCTION public.send_appointment_confirmation_trigger()
RETURNS trigger AS $$
DECLARE
  endpoint TEXT := 'https://aglkojxywicbqtwwxqlk.supabase.co/functions/v1/send-appointment-confirmation';
  payload JSONB;
  headers JSONB := jsonb_build_object('Content-Type', 'application/json');
BEGIN
  payload := jsonb_build_object('appointment_id', NEW.id);

  BEGIN
    PERFORM * FROM http_post(endpoint, headers, payload);
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'Unable to call send-appointment-confirmation: %', SQLERRM;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trigger_send_appointment_confirmation ON public.appointments;
CREATE TRIGGER trigger_send_appointment_confirmation
AFTER INSERT ON public.appointments
FOR EACH ROW
EXECUTE FUNCTION public.send_appointment_confirmation_trigger();
