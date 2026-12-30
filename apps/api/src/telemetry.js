// Loaded before the app (see "start" in package.json) so it can watch every library.
// Tracing stays off until OTEL_EXPORTER_OTLP_ENDPOINT is set. Railway sets it, with the other
// OTEL_ variables, when tracing is turned on for the service.
if (process.env.OTEL_EXPORTER_OTLP_ENDPOINT && process.env.OTEL_SDK_DISABLED !== 'true') {
  const { register } = await import('node:module');
  register('@opentelemetry/instrumentation/hook.mjs', import.meta.url);

  const [sdkNode, exporter, httpLib, expressLib, mongoLib] = await Promise.all([
    import('@opentelemetry/sdk-node'),
    import('@opentelemetry/exporter-trace-otlp-http'),
    import('@opentelemetry/instrumentation-http'),
    import('@opentelemetry/instrumentation-express'),
    import('@opentelemetry/instrumentation-mongodb'),
  ]);
  process.env.OTEL_SERVICE_NAME ||= 'storyloom-api';
  const sdk = new sdkNode.NodeSDK({
    traceExporter: new exporter.OTLPTraceExporter(),
    instrumentations: [
      new httpLib.HttpInstrumentation({
        ignoreIncomingRequestHook: (req) => /^\/api\/(health|live)/.test(req.url || ''),
      }),
      new expressLib.ExpressInstrumentation({ ignoreLayersType: ['middleware'] }),
      new mongoLib.MongoDBInstrumentation(),
    ],
  });
  sdk.start();
  globalThis.stopTelemetry = () => sdk.shutdown();
}
