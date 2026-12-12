"use client";

import {
  useEffect,
  useState,
  useCallback,
  FormEvent,
  useRef,
} from "react";
import { api, IBotRule } from "../../config";
import {
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  Modal,
  Page,
  Switch,
  Textarea,
} from "@/components/ui";

const EMPTY_FORM = {
  title: "",
  description: "",
  rule: "",
  imageId: null as number | null,
  imageEnabled: true,
  imageCooldownHours: 24,
};

export default function BotRulesPage() {
  const [rules, setRules] = useState<IBotRule[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);

  const [formData, setFormData] = useState(EMPTY_FORM);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [mediaPreview, setMediaPreview] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const previewObjectUrlRef = useRef<string | null>(null);

  const fetchRules = useCallback(async () => {
    setIsLoading(true);
    const data = await api.getBotRules();
    setRules(data);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchRules();
  }, [fetchRules]);

  useEffect(() => {
    return () => {
      if (previewObjectUrlRef.current) {
        URL.revokeObjectURL(previewObjectUrlRef.current);
      }
    };
  }, []);

  function revokePreview() {
    if (previewObjectUrlRef.current) {
      URL.revokeObjectURL(previewObjectUrlRef.current);
      previewObjectUrlRef.current = null;
    }
  }

  const openModalForCreate = () => {
    setFormData(EMPTY_FORM);
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(null);
    setImageError(null);
    setEditingRuleId(null);
    setIsModalOpen(true);
  };

  const openModalForEdit = (rule: IBotRule) => {
    setFormData({
      title: rule.title,
      description: rule.description || "",
      rule: rule.rule || "",
      imageId: rule.imageId,
      imageEnabled: rule.imageEnabled,
      imageCooldownHours: rule.imageCooldownHours,
    });
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(rule.image?.url ?? null);
    setImageError(null);
    setEditingRuleId(rule.id);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setFormData(EMPTY_FORM);
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(null);
    setImageError(null);
    setEditingRuleId(null);
  };

  function handleImageUpload(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    revokePreview();
    const previewUrl = URL.createObjectURL(file);
    previewObjectUrlRef.current = previewUrl;
    setMediaPreview(previewUrl);
    setSelectedFile(file);
    setFormData((current) => ({ ...current, imageId: null }));
    setImageError(null);

    if (imageInputRef.current) imageInputRef.current.value = "";
  }

  function handleRemoveImage() {
    revokePreview();
    setSelectedFile(null);
    setMediaPreview(null);
    setFormData((current) => ({ ...current, imageId: null }));
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    if (!formData.title.trim()) {
      alert("O título é obrigatório.");
      return;
    }

    setIsSubmitting(true);
    let uploadedMediaId: number | null = null;

    try {
      let imageId = formData.imageId;

      if (selectedFile) {
        setIsUploadingImage(true);
        const uploaded = await api.uploadMedia(selectedFile);
        uploadedMediaId = uploaded.id;
        imageId = uploaded.id;
      }

      const payload = {
        title: formData.title,
        description: formData.description || null,
        rule: formData.rule || null,
        imageId,
        imageEnabled: formData.imageEnabled,
        imageCooldownHours: Number(formData.imageCooldownHours) || 0,
      };

      if (editingRuleId) {
        const updated = await api.updateBotRule(editingRuleId, payload);
        if (updated) {
          setRules((prev) =>
            prev.map((rule) => (rule.id === editingRuleId ? updated : rule)),
          );
          closeModal();
        } else {
          if (uploadedMediaId) {
            await api.deleteMedia(uploadedMediaId).catch(() => undefined);
          }
          alert("Erro ao atualizar. Verifique se o título já existe.");
        }
      } else {
        const created = await api.createBotRule(payload);
        if (created) {
          setRules((prev) => [...prev, created]);
          closeModal();
        } else {
          if (uploadedMediaId) {
            await api.deleteMedia(uploadedMediaId).catch(() => undefined);
          }
          alert("Erro ao criar. O título pode já estar em uso.");
        }
      }
    } catch (error) {
      if (uploadedMediaId) {
        await api.deleteMedia(uploadedMediaId).catch(() => undefined);
      }
      setImageError(
        error instanceof Error ? error.message : "Falha ao enviar a imagem.",
      );
    } finally {
      setIsUploadingImage(false);
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    const isConfirmed = window.confirm(
      "Deseja realmente excluir esta regra? A IA deixará de utilizá-la imediatamente.",
    );
    if (!isConfirmed) return;

    const previousRules = [...rules];
    setRules((prev) => prev.filter((r) => r.id !== id));

    const success = await api.deleteBotRule(id);
    if (!success) {
      alert("Falha ao excluir regra.");
      setRules(previousRules);
    }
  };

  if (isLoading) {
    return (
      <Page title="Regras da IA">
        <div className="flex h-64 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-600 border-t-transparent" />
        </div>
      </Page>
    );
  }

  return (
    <Page
      title="Regras da IA"
      description="Gerencie as diretrizes de comportamento e conhecimento do assistente virtual."
      actions={<Button onClick={openModalForCreate}>+ Nova regra</Button>}
    >
      {rules.length === 0 ? (
        <EmptyState
          title="Nenhuma regra cadastrada"
          description='Clique em "Nova regra" para iniciar.'
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
              <thead className="bg-gray-50">
                <tr>
                  {["Título / Gatilho", "Descrição (uso da IA)", "Ações"].map(
                    (label) => (
                      <th
                        key={label}
                        className={`px-6 py-3 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                          label === "Ações" ? "text-right" : ""
                        }`}
                      >
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rules.map((rule) => (
                  <tr
                    key={rule.id}
                    className="align-top transition-colors hover:bg-gray-50/60"
                  >
                    <td className="max-w-[250px] px-6 py-5 font-medium text-gray-900">
                      {rule.title}
                      {rule.image && (
                        <img
                          src={rule.image.url}
                          alt="Imagem da regra"
                          className="mt-2 h-12 w-20 rounded border border-gray-200 object-cover"
                        />
                      )}
                    </td>
                    <td className="max-w-2xl px-6 py-5 leading-relaxed text-gray-700">
                      <span className="whitespace-pre-wrap">
                        {rule.description || (
                          <span className="italic text-gray-400">
                            Sem descrição
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-6 py-5 text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => openModalForEdit(rule)}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={rule.id === 1}
                          onClick={() => handleDelete(rule.id)}
                        >
                          Excluir
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingRuleId ? "Editar regra" : "Criar nova regra"}
        size="xl"
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <Field label="Título" required htmlFor="title">
            <Input
              id="title"
              type="text"
              required
              placeholder="Ex: Políticas importantes"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
            />
          </Field>

          <Field
            label="Descrição / gatilho (o que a IA deve saber para usar esta regra)"
            htmlFor="description"
          >
            <Textarea
              id="description"
              rows={2}
              placeholder="Ex: Utilize para responder sobre horários de entrada e saída..."
              value={formData.description}
              onChange={(e) =>
                setFormData({ ...formData, description: e.target.value })
              }
            />
          </Field>

          <Field
            label="Conteúdo da regra (conhecimento e mensagem da imagem)"
            htmlFor="rule"
            hint="Quando a regra tiver imagem, este conteúdo é a base da legenda. Se houver link, escreva-o aqui."
          >
            <Textarea
              id="rule"
              rows={10}
              placeholder={
                "Ex: - Check-in: A partir das 14h\n- Check-out: Até as 12h..."
              }
              value={formData.rule}
              onChange={(e) =>
                setFormData({ ...formData, rule: e.target.value })
              }
            />
          </Field>

          <div className="rounded-xl border border-gray-200 p-5">
            <h3 className="text-base font-semibold text-gray-900">
              Imagem da regra (opcional)
            </h3>
            <p className="mt-1 text-sm text-gray-500">
              A IA pode enviar esta imagem quando usar a regra. O envio respeita
              o cooldown; ela pode reativar com resend quando o cliente pedir
              para reenviar.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => imageInputRef.current?.click()}
                disabled={isUploadingImage}
              >
                {isUploadingImage
                  ? "Enviando imagem..."
                  : mediaPreview
                    ? "Trocar imagem"
                    : "Escolher imagem"}
              </Button>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleImageUpload}
                disabled={isUploadingImage}
                className="hidden"
              />

              {mediaPreview && (
                <>
                  <img
                    src={mediaPreview}
                    alt="Pré-visualização da imagem"
                    className="h-16 w-24 rounded border border-gray-200 object-cover"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleRemoveImage}
                    className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  >
                    Remover imagem
                  </Button>
                </>
              )}
            </div>

            {imageError && (
              <p className="mt-2 text-xs text-red-600">{imageError}</p>
            )}

            <p className="mt-2 text-xs text-gray-500">
              A imagem é enviada ao salvar. Trocar/remover a imagem ou excluir a
              regra apaga o arquivo do servidor.
            </p>

            <p className="mt-3 rounded-lg bg-blue-50 p-3 text-xs text-blue-800">
              A legenda da imagem usa o <strong>conteúdo da regra</strong> como
              base. A IA pode adaptar o texto com o contexto da conversa.
            </p>

            <div className="mt-4 flex flex-wrap items-end gap-6">
              <Field
                label="Cooldown da imagem (horas)"
                htmlFor="image-cooldown"
                hint="0 desativa o cooldown."
                className="w-40"
              >
                <Input
                  id="image-cooldown"
                  type="number"
                  min={0}
                  value={formData.imageCooldownHours}
                  onChange={(event) =>
                    setFormData((current) => ({
                      ...current,
                      imageCooldownHours: Number(event.target.value) || 0,
                    }))
                  }
                />
              </Field>

              <div className="flex items-center gap-3 pb-5">
                <Switch
                  checked={formData.imageEnabled}
                  onCheckedChange={(checked) =>
                    setFormData((current) => ({
                      ...current,
                      imageEnabled: checked,
                    }))
                  }
                  label={
                    formData.imageEnabled
                      ? "Desativar envio de imagem"
                      : "Ativar envio de imagem"
                  }
                />
                <span className="text-sm font-medium text-gray-700">
                  Enviar imagem quando esta regra for usada
                </span>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
            <Button
              variant="secondary"
              onClick={closeModal}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting || isUploadingImage}>
              {isUploadingImage
                ? "Enviando imagem..."
                : isSubmitting
                  ? "Salvando..."
                  : "Salvar regra"}
            </Button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
