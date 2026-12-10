/* eslint-disable @next/next/no-img-element */
"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Loader2, Sparkles, Trash2, UploadCloud } from "lucide-react";
import {
  createTryOnJob,
  deleteAiUserImage,
  fetchTryOnImageObjectUrl,
  getTryOnEligibility,
  getTryOnImageProxyUrl,
  pollTryOnUntilFinished,
  uploadAiUserImage,
} from "@/lib/api/ai";
import type { AiMessage, TryOnJob } from "@/lib/ai/types";
import { getTryOnEligibilityMessage } from "@/lib/ai/try-on-eligibility";
import type { Product } from "@/lib/types";
import {
  useTryOnEligibility,
  type TryOnEligibilityState,
} from "@/hooks/use-try-on-eligibility";
import { useToast } from "@/hooks/use-toast";
import { getApiErrorMessage } from "@/lib/api/errors";
import { AiMessageThread } from "@/components/ai/ai-message-thread";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

type AiTryOnPanelProps = {
  sessionId?: string;
  ensureSession: () => Promise<string | null>;
  defaultProduct?: Product;
  products?: Product[];
  allowProductSelection?: boolean;
  eligibilityState?: TryOnEligibilityState;
  onJobCreated?: (job: TryOnJob) => void | Promise<void>;
  onJobCompleted?: (job: TryOnJob) => void | Promise<void>;
  onResultReady?: (payload: {
    imageUrl: string;
    job: TryOnJob;
    message: AiMessage;
  }) => void | Promise<void>;
  variant?: "default" | "product-premium";
};

function buildLocalMessage(input: {
  id: string;
  sessionId: string;
  role: AiMessage["role"];
  content: string;
  imageUrl?: string;
}) {
  const message: AiMessage = {
    id: input.id,
    sessionId: input.sessionId,
    userId: "local",
    role: input.role,
    content: input.content,
    createdAt: new Date().toISOString(),
  };

  if (input.imageUrl) {
    message.attachments = [
      {
        assetId: `${input.id}_image`,
        url: input.imageUrl,
        mimeType: "image/png",
        kind: input.role === "user" ? "user_upload" : "output_image",
      },
    ];
  }

  return message;
}

export function AiTryOnPanel({
  sessionId,
  ensureSession,
  defaultProduct,
  products = [],
  allowProductSelection = false,
  eligibilityState,
  onJobCreated,
  onJobCompleted,
  onResultReady,
}: AiTryOnPanelProps) {
  const { toast } = useToast();
  const [selectedProductId, setSelectedProductId] = useState(
    defaultProduct?.id ?? "",
  );
  const [productQuery, setProductQuery] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFilePreview, setSelectedFilePreview] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [processingStage, setProcessingStage] = useState("");
  const [uploadedAssetId, setUploadedAssetId] = useState<string | null>(null);
  const [resultImageUrl, setResultImageUrl] = useState("");
  const runLockRef = useRef(false);
  const [threadMessages, setThreadMessages] = useState<AiMessage[]>([]);

  useEffect(() => {
    if (defaultProduct?.id) {
      setSelectedProductId(defaultProduct.id);
    }
  }, [defaultProduct?.id]);

  useEffect(() => {
    if (!selectedFile) {
      setSelectedFilePreview("");
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setSelectedFilePreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedFile]);

  const visibleProducts = !allowProductSelection
    ? []
    : products
        .filter((product) =>
          `${product.name} ${product.category}`
            .toLowerCase()
            .includes(productQuery.toLowerCase().trim()),
        )
        .slice(0, 4);

  const selectedProduct =
    products.find((product) => product.id === selectedProductId) ??
    defaultProduct ??
    null;
  const useProvidedEligibility = Boolean(
    eligibilityState && defaultProduct?.id === selectedProductId,
  );
  const fetchedEligibility = useTryOnEligibility(
    selectedProductId || undefined,
    !useProvidedEligibility,
  );
  const activeEligibility = useProvidedEligibility
    ? eligibilityState!
    : fetchedEligibility;
  const isSelectedProductEligible =
    activeEligibility.eligibility?.eligible === true;

  async function handleClearPhoto() {
    if (isRunning) {
      return;
    }

    if (uploadedAssetId) {
      try {
        await deleteAiUserImage(uploadedAssetId);
      } catch {
        toast({ variant: "destructive", title: "No se pudo eliminar la foto", description: "Intenta de nuevo; conservamos la referencia para poder borrarla." });
        return false;
      }
    }

    setSelectedFile(null);
    setUploadedAssetId(null);
    setResultImageUrl("");
    setProcessingStage("");
    return true;
  }

  async function handleSelectFile(file: File | null) {
    if (uploadedAssetId && !(await handleClearPhoto())) return;
    setResultImageUrl("");
    setSelectedFile(file);
  }

  async function handleRunTryOn() {
    if (runLockRef.current || isRunning) {
      return;
    }

    if (!selectedFile) {
      toast({
        variant: "destructive",
        title: "Imagen requerida",
        description: "Selecciona una imagen.",
      });
      return;
    }

    if (!selectedProduct) {
      toast({
        variant: "destructive",
        title: "Producto requerido",
        description: "Selecciona un producto.",
      });
      return;
    }

    if (activeEligibility.isLoading) {
      toast({
        title: "Verificando producto",
        description: "Espera un momento mientras validamos su disponibilidad.",
      });
      return;
    }

    if (activeEligibility.hasError || !activeEligibility.eligibility) {
      toast({
        variant: "destructive",
        title: "No se pudo verificar el producto",
        description: "Intenta de nuevo antes de generar la vista previa.",
      });
      return;
    }

    if (!isSelectedProductEligible) {
      toast({
        variant: "destructive",
        title: "Producto no compatible",
        description: getTryOnEligibilityMessage(
          activeEligibility.eligibility,
        ),
      });
      return;
    }

    if (!consentAccepted) {
      toast({
        variant: "destructive",
        title: "Consentimiento",
        description: "Acepta los términos.",
      });
      return;
    }

    const activeSessionId = sessionId || (await ensureSession());
    if (!activeSessionId) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "No hay sesión activa.",
      });
      return;
    }

    runLockRef.current = true;
    setIsRunning(true);
    setProcessingStage("Subiendo tu foto...");
    setResultImageUrl("");

    const userMessageId = `tryon_user_${Date.now()}`;
    setThreadMessages((currentMessages) => [
      ...currentMessages,
      buildLocalMessage({
        id: userMessageId,
        sessionId: activeSessionId,
        role: "user",
        content: `Probando ${selectedProduct.name}`,
        imageUrl: selectedFilePreview,
      }),
    ]);

    let cleanupAssetId: string | null = null;
    try {
      const asset = await uploadAiUserImage(selectedFile, activeSessionId);
      setUploadedAssetId(asset.id);
      cleanupAssetId = asset.id;
      const assetEligibility = await getTryOnEligibility({
        productId: selectedProduct.id,
        userImageAssetId: asset.id,
        sessionId: activeSessionId,
      });
      if (!assetEligibility.eligible) {
        throw new Error(getTryOnEligibilityMessage(assetEligibility));
      }

      setProcessingStage("Creando vista previa...");
      cleanupAssetId = null;
      const idempotencyKey = `tryon_${activeSessionId}_${selectedProduct.id}_${asset.id}`;
      const createdJob = await createTryOnJob({
        sessionId: activeSessionId,
        productId: selectedProduct.id,
        userImageAssetId: asset.id,
        consentAccepted: true,
        idempotencyKey,
      });

      await onJobCreated?.(createdJob);
      setProcessingStage(
        createdJob.status === "processing"
          ? "Generando con IA..."
          : "En cola de procesamiento...",
      );

      const completedJob = await pollTryOnUntilFinished(createdJob.id);
      await onJobCompleted?.(completedJob);

      if (completedJob.status === "completed") {
        if (!completedJob.outputAssetId && !completedJob.outputImageUrl) {
          throw new Error(
            "Se generó el try-on, pero no se recibió la imagen final.",
          );
        }

        // El proxy exige App Check; un <img> no puede enviar ese header,
        // así que se descarga con fetch y se muestra como object URL.
        const url = await fetchTryOnImageObjectUrl(completedJob.id).catch(
          () => getTryOnImageProxyUrl(completedJob.id),
        );
        setResultImageUrl(url);
        setProcessingStage("");

        const assistantMessage = buildLocalMessage({
          id: `tryon_result_${completedJob.id}`,
          sessionId: activeSessionId,
          role: "assistant",
          content: "¡Listo! Aquí tienes tu vista previa.",
          imageUrl: url,
        });

        setThreadMessages((currentMessages) => [
          ...currentMessages,
          assistantMessage,
        ]);
        await onResultReady?.({
          imageUrl: url,
          job: completedJob,
          message: assistantMessage,
        });
      } else {
        throw new Error(completedJob.errorMessage || "Error al generar");
      }
    } catch (caughtError) {
      if (cleanupAssetId) {
        try {
          await deleteAiUserImage(cleanupAssetId);
          setUploadedAssetId(null);
        } catch {
          toast({ variant: "destructive", title: "Foto pendiente de eliminar", description: "Usa Eliminar foto para reintentar sin perder la referencia." });
        }
      }
      const message = getApiErrorMessage(caughtError);
      setThreadMessages((currentMessages) => [
        ...currentMessages,
        buildLocalMessage({
          id: `tryon_error_${Date.now()}`,
          sessionId: activeSessionId,
          role: "assistant",
          content: `No se pudo procesar: ${message}`,
        }),
      ]);
      toast({ variant: "destructive", title: "Fallo", description: message });
      setProcessingStage("");
    } finally {
      setIsRunning(false);
      runLockRef.current = false;
    }
  }

  const hasThread = threadMessages.length > 0 || isRunning;

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col overflow-hidden">
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            <h3 className="text-xs font-bold uppercase tracking-tight">
              Probador Virtual
            </h3>
          </div>

          {selectedProduct && !allowProductSelection && (
            <div className="flex items-center gap-3 rounded-xl border bg-background/50 p-2">
              <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-muted border">
                <Image
                  src={selectedProduct.images[0]}
                  alt={selectedProduct.name}
                  fill
                  sizes="40px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-bold">
                  {selectedProduct.name}
                </p>
                <p className="text-[10px] text-muted-foreground uppercase">
                  {selectedProduct.category}
                </p>
              </div>
            </div>
          )}

          {allowProductSelection && (
            <div className="space-y-2">
              <Input
                value={productQuery}
                onChange={(e) => setProductQuery(e.target.value)}
                placeholder="Buscar producto..."
                className="h-8 text-xs rounded-lg"
              />
              <div className="grid gap-1.5 sm:grid-cols-2">
                {visibleProducts.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedProductId(p.id)}
                    className={cn(
                      "rounded-lg border p-2 text-left text-[10px] transition",
                      p.id === selectedProductId
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "bg-background hover:border-primary/30",
                    )}
                  >
                    <p className="truncate font-bold">{p.name}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {hasThread ? (
            <div className="rounded-2xl border bg-muted/5 overflow-hidden">
              <AiMessageThread
                messages={threadMessages}
                isLoading={false}
                streamStatus={isRunning ? processingStage || "Generando tu estilo..." : ""}
                emptyTitle=""
                emptyDescription=""
                className="h-[min(45vh,360px)]"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-6 text-center space-y-2 opacity-60">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/5">
                <UploadCloud className="h-6 w-6 text-primary" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold">Sube tu foto</p>
                <p className="text-[10px] max-w-[240px] leading-tight">
                  Usa una foto tuya de cuerpo completo o de torso, con buena luz,
                  fondo simple y una sola persona visible.
                </p>
              </div>
            </div>
          )}
          {resultImageUrl && selectedFilePreview && (
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Tu foto
                </p>
                <div className="relative aspect-[3/4] overflow-hidden rounded-xl border bg-muted">
                  <img
                    src={selectedFilePreview}
                    alt="Tu foto original para comparar con el resultado del probador virtual"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase text-muted-foreground">
                  Vista previa IA
                </p>
                <div className="relative aspect-[3/4] overflow-hidden rounded-xl border bg-muted">
                  <img
                    src={resultImageUrl}
                    alt="Resultado del probador virtual con el producto seleccionado"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          )}

          <p className="text-[9px] leading-tight text-muted-foreground">
            Vista generada con IA: no garantiza talla, ajuste ni fidelidad exacta.
            Usa la guía de tallas del producto para tu compra.
          </p>
        </div>
      </ScrollArea>

      <div className="border-t bg-muted/30 p-4 space-y-3 shadow-inner">
        <div className="space-y-3">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="ai-tryon-file"
              className={cn(
                "flex h-9 cursor-pointer items-center justify-center rounded-xl border border-dashed text-xs font-bold transition-all",
                selectedFile
                  ? "border-primary/50 bg-primary/5 text-primary"
                  : "border-border bg-background hover:border-primary/30",
              )}
            >
              <UploadCloud className="mr-2 h-4 w-4" />
              {selectedFile ? "Cambiar mi foto" : "Seleccionar mi foto"}
            </label>
            <Input
              id="ai-tryon-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => void handleSelectFile(e.target.files?.[0] ?? null)}
              disabled={isRunning}
              className="sr-only"
            />
            {selectedFile && (
              <div className="flex items-center justify-center gap-2">
                <p className="text-[10px] text-center text-primary font-bold">
                  Foto lista para procesar
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-[10px]"
                  onClick={() => void handleClearPhoto()}
                  disabled={isRunning}
                  aria-label="Eliminar foto seleccionada"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border bg-background/80 p-2.5 shadow-xs">
            <Checkbox
              id="ai-tryon-consent"
              checked={consentAccepted}
              onCheckedChange={(checked) =>
                setConsentAccepted(checked === true)
              }
              disabled={isRunning}
              className="mt-0.5"
            />
            <span className="text-[9px] leading-tight text-muted-foreground font-medium">
              Acepto procesar mi imagen con IA solo para generar esta vista previa.
              No se reutiliza para entrenamiento ni publicidad. Se elimina
              automaticamente despues del procesamiento.
            </span>
          </label>

          <Button
            className="h-11 w-full rounded-xl text-xs font-bold shadow-lg transition-transform active:scale-95"
            disabled={
              isRunning ||
              activeEligibility.isLoading ||
              !selectedFile ||
              !consentAccepted ||
              !isSelectedProductEligible
            }
            onClick={() => activeEligibility.hasError ? activeEligibility.refetch?.() : void handleRunTryOn()}
            aria-busy={isRunning}
          >
            {isRunning ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {processingStage || "Procesando..."}
              </>
            ) : activeEligibility.isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Verificando producto...
              </>
            ) : activeEligibility.hasError ? (
              "Reintentar verificacion"
            ) : !isSelectedProductEligible && activeEligibility.eligibility ? (
              "Producto no compatible"
            ) : (
              "Ver cómo me queda"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}

