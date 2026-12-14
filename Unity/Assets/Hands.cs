using UnityEngine;

sealed class Hands
{
    readonly Transform wrist;
    readonly LineRenderer line;
    readonly int side;

    public Hands(Transform view, int side)
    {
        this.side = side;
        wrist = new GameObject("Glove").transform;
        wrist.SetParent(view, false);
        var dark = new Material(Resources.Load<Shader>("Suit")) { color = new Color(.065f, .074f, .115f) };
        var red = new Material(dark) { color = new Color(.78f, .055f, .14f) };
        void Piece(Vector3 position, Vector3 size, Material mat, float curl = 0)
        {
            var part = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            part.GetComponent<Collider>().enabled = false;
            part.transform.SetParent(wrist, false);
            part.transform.localPosition = position;
            part.transform.localScale = size;
            part.transform.localRotation = Quaternion.Euler(curl, 0, 0);
            part.GetComponent<Renderer>().sharedMaterial = mat;
        }
        Piece(new Vector3(0, -.105f, -.19f), new Vector3(.109f, .11f, .52f), dark, -28);
        Piece(new Vector3(0, -.036f, -.066f), new Vector3(.104f, .105f, .052f), red, -28);
        Piece(Vector3.zero, new Vector3(.12f, .068f, .151f), dark);
        Piece(new Vector3(-side * .06f, .012f, .025f), new Vector3(.04f, .047f, .086f), red, -34);
        for (int i = 0; i < 4; i++)
        {
            bool bent = i == 1 || i == 2;
            Piece(new Vector3((i - 1.5f) * .026f, .016f, bent ? .069f : .097f),
                new Vector3(.026f, .03f, bent ? .058f : .101f), red, bent ? -72 : -15);
        }
        line = new GameObject("Silk").AddComponent<LineRenderer>();
        line.sharedMaterial = new Material(dark) { color = new Color(.78f, .94f, 1) };
        line.startWidth = .008f;
        line.endWidth = .045f;
        line.numCornerVertices = 3;
    }

    public void Draw(Web web, bool visible, float speed)
    {
        wrist.gameObject.SetActive(visible);
        line.enabled = visible && web != null;
        if (!visible) return;
        wrist.localPosition = new Vector3(side * (web == null ? .32f : .21f), web == null ? -.29f + speed * .0005f : -.14f, .46f);
        wrist.localRotation = Quaternion.Euler(-12, -side * 18, side * 24);
        if (web == null) return;
        line.positionCount = web.points.Count + 1;
        line.SetPosition(0, wrist.TransformPoint(0, .041f, .027f));
        for (int j = 0; j < web.points.Count; j++) line.SetPosition(j + 1, web.points[j]);
    }
}
