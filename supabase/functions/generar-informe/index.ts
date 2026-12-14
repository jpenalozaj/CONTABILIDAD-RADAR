// RADAR — Edge Function: generar-informe
//
// Unico lugar donde RADAR llama a la API de Anthropic. La API key nunca
// puede vivir en el frontend (cualquiera que abra las herramientas de
// desarrollador la veria) -- esta funcion la guarda como secreto de
// Supabase y hace la llamada en nombre del usuario ya autenticado (la
// verificacion de JWT la hace la plataforma de Edge Functions antes de que
// el request llegue aca, asi que nadie sin sesion puede gastar la cuota).
//
// Deliberado: el cliente (src/App.jsx) sigue armando el `prompt` completo
// para cada evaluacion (F22/Tributario/Financiero/360 tienen preguntas y
// estructura distintas) -- esta funcion solo hace la llamada con el
// secreto, no duplica esa logica de negocio en TypeScript.
//
// Como desplegar (requiere la Supabase CLI -- `npm i -g supabase`):
//   supabase login
//   supabase link --project-ref TU_PROJECT_REF
//   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
//   supabase functions deploy generar-informe
//
// Revisar MODEL contra los IDs vigentes en tu cuenta de Anthropic al
// desplegar -- no asumir que "claude-sonnet-4-6" sigue sirviendo.

const MODEL = "claude-sonnet-4-6";
const MAX_TOKENS = 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const jsonHeaders = { ...corsHeaders, "Content-Type": "application/json" };

  try {
    const { prompt } = await req.json();
    if (!prompt || typeof prompt !== "string") {
      return new Response(JSON.stringify({ error: "Falta 'prompt'" }), {
        status: 400,
        headers: jsonHeaders,
      });
    }

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: "ANTHROPIC_API_KEY no configurada (supabase secrets set)" }),
        { status: 500, headers: jsonHeaders },
      );
    }

    const anthropicResp = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!anthropicResp.ok) {
      const detail = await anthropicResp.text();
      return new Response(
        JSON.stringify({ error: "Anthropic " + anthropicResp.status, detail }),
        { status: 502, headers: jsonHeaders },
      );
    }

    const data = await anthropicResp.json();
    const text = (data.content || [])
      .filter((c: { type: string }) => c.type === "text")
      .map((c: { text: string }) => c.text)
      .join("\n");

    if (!text) {
      return new Response(JSON.stringify({ error: "Respuesta vacia" }), {
        status: 502,
        headers: jsonHeaders,
      });
    }

    return new Response(JSON.stringify({ text }), { headers: jsonHeaders });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), {
      status: 500,
      headers: jsonHeaders,
    });
  }
});
